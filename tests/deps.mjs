// Shared dependency resolver for the jsdom test suites (smoke.mjs, sync.mjs).
//
// 本仓库不安装依赖：测试用到的 react / react-dom / jsdom 都借用本机 DSH
// checkout 的 node_modules 与 pnpm 虚拟目录。这里把它们集中解析一次，
// 免得各个套件各写一份绝对路径，一升级 React 就集体 MODULE_NOT_FOUND。
//
// 解析顺序（每一类依赖各自独立走一遍）：
//   1. 环境变量覆盖：DSN_TEST_REACT / DSN_TEST_REACT_DOM / DSN_TEST_JSDOM，
//      指向该包的目录（也可以指向其 package.json）。
//   2. 仓库自身 node_modules（createRequire 正常解析，装了依赖就走这里）。
//   3. DSH checkout 的 .pnpm 虚拟目录里按 <name>@<version>[(_|(]...) 匹配目录名；
//      checkout 位置可用 DSH_REPO 覆盖，默认 D:\Desktop\deepseek-harness。
//      react-dom 必须与选中的 react 主版本一致，同主版本内取最高版本，
//      所以优先命中与生产一致的 React 19.x。
//   4. 都失败就抛出带修复指引的中文错误，说明该设置哪个环境变量。
//
// 用法：
//   import { resolveTestDeps } from './deps.mjs'
//   const { React, ReactDOMClient, ReactDOM, JSDOM, versions, paths } = resolveTestDeps()
import { existsSync, readdirSync, readFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import { dirname, isAbsolute, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

const here = dirname(fileURLToPath(import.meta.url))
/** 本仓库根目录（tests/ 的上一级）。 */
export const ROOT = join(here, '..')

/** DSH checkout 根目录，可用 DSH_REPO 覆盖。 */
export function dshRepo() {
  const override = process.env.DSH_REPO
  return override && override.trim() ? resolve(override) : 'D:\\Desktop\\deepseek-harness'
}

/** 环境变量名 → 包名。 */
const ENV_KEYS = {
  react: 'DSN_TEST_REACT',
  'react-dom': 'DSN_TEST_REACT_DOM',
  jsdom: 'DSN_TEST_JSDOM',
}

/**
 * 把一个环境变量值规整成包目录：允许传包目录，也允许传 package.json。
 * @param value - 环境变量原文。
 * @returns 解析后的绝对路径，或 null（未设置）。
 */
function normalizeEnvPath(value) {
  if (!value || !value.trim()) return null
  const raw = value.trim().replace(/^"(.*)"$/, '$1')
  const path = isAbsolute(raw) ? raw : resolve(process.cwd(), raw)
  return path.endsWith('.json') ? dirname(path) : path
}

/**
 * 读包自己的 package.json，拿真实 name / version。
 * @param dir - 包目录。
 * @returns {{ name: string, version: string }} 或 null（不是合法的包目录）。
 */
function readPackage(dir) {
  const manifest = join(dir, 'package.json')
  if (!existsSync(manifest)) return null
  try {
    const json = JSON.parse(readFileSync(manifest, 'utf8'))
    if (!json || typeof json.version !== 'string') return null
    return { name: json.name || '', version: json.version }
  } catch (error) {
    return null
  }
}

/**
 * 拆版本号成数字数组，用于比较。
 * @param version - "19.3.1-beta.0" 这类版本号。
 * @returns 数字数组，预发布标签排在正式版之后。
 */
function versionParts(version) {
  const [core, ...rest] = String(version).split('+')[0].split('-')
  const numbers = core.split('.').map((part) => Number.parseInt(part, 10) || 0)
  while (numbers.length < 3) numbers.push(0)
  // 是同版本 core 时，预发布版本比正式版低。
  numbers.push(rest.length === 0 ? 1 : 0)
  return numbers
}

/**
 * 比较两个版本号。
 * @returns 负数 / 0 / 正数。
 */
export function compareVersions(a, b) {
  const left = versionParts(a)
  const right = versionParts(b)
  const length = Math.max(left.length, right.length)
  for (let index = 0; index < length; index += 1) {
    const diff = (left[index] || 0) - (right[index] || 0)
    if (diff !== 0) return diff
  }
  return 0
}

/** 取主版本号。 */
function majorOf(version) {
  return Number.parseInt(String(version).split('.')[0], 10)
}

/**
 * pnpm 目录名 → 版本。
 * .pnpm 里的目录名形如 react@19.3.1、react-dom@19.3.1_react@19.3.1、
 * jsdom@29.1.1_@noble+hashes@2.4.0；peer 后缀一律 '_' 或 '(' 开头，
 * 所以只取 @ 之后到这些字符之前的部分。
 * @param dirName - .pnpm 子目录名。
 * @param name - 包名。
 * @returns 版本字符串，或 null（不是这个包的目录）。
 */
function versionFromPnpmDir(dirName, name) {
  const prefix = `${name}@`
  if (!dirName.startsWith(prefix)) return null
  const rest = dirName.slice(prefix.length)
  const cut = rest.search(/[_(]/)
  return cut === -1 ? rest : rest.slice(0, cut)
}

/**
 * 列出 DSH checkout 里这个包的所有候选。
 * 先看 <repo>/node_modules/<name> 的直接链接（可能已被别的包 hoist 上来），
 * 再看 <repo>/node_modules/.pnpm/ 下以 "<name>@<版本>" 开头的目录里的 node_modules/<name>。
 * @param name - 包名。
 * @returns {{ dir: string, version: string, source: string }[]} 候选列表。
 */
function dshCandidates(name) {
  const repo = dshRepo()
  const found = []
  const hoisted = join(repo, 'node_modules', name)
  const hoistedManifest = readPackage(hoisted)
  if (hoistedManifest && typeof hoistedManifest.version === 'string') {
    found.push({ dir: hoisted, version: hoistedManifest.version, source: hoisted })
  }
  const pnpm = join(repo, 'node_modules', '.pnpm')
  if (!existsSync(pnpm)) return found
  for (const entry of readdirSync(pnpm)) {
    const version = versionFromPnpmDir(entry, name)
    if (!version) continue
    const dir = join(pnpm, entry, 'node_modules', name)
    if (!existsSync(dir)) continue
    const manifest = readPackage(dir)
    // 目录名里的版本必须与包内声明一致，避免拿到半安装的残留。
    if (!manifest || manifest.version !== version) continue
    if (found.some((candidate) => candidate.dir === dir)) continue
    found.push({ dir, version, source: dir })
  }
  return found
}

/**
 * 仓库自身 node_modules 里能否解析到这个包。
 * @param name - 包名。
 * @returns {{ dir: string, version: string } | null}
 */
function repoCandidate(name) {
  const requireFromRoot = createRequire(join(ROOT, 'package.json'))
  try {
    const entry = requireFromRoot.resolve(name)
    // 从入口文件往上找它所属的包目录。
    let dir = dirname(entry)
    for (let depth = 0; depth < 8; depth += 1) {
      const manifest = readPackage(dir)
      if (manifest && manifest.name === name) return { dir, version: manifest.version }
      const parent = dirname(dir)
      if (parent === dir) break
      dir = parent
    }
    // 解析到了但读不出 name（极少数布局），仍然用它。
    return { dir: dirname(entry), version: 'unknown' }
  } catch (error) {
    return null
  }
}

/**
 * 拼一条"怎么修"的提示。
 * @param name - 包名。
 * @returns 中文指引。
 */
function hintFor(name) {
  const env = ENV_KEYS[name]
  return [
    `  • 设置 ${env} 指向该包目录（绝对路径），例如：`,
    `      $env:${env} = 'D:\\path\\to\\${name}'`,
    `  • 或在 ${join(ROOT, 'package.json')} 所在目录执行 npm install ${name}`,
    `  • 或把 DSH_REPO 指向一个包含 node_modules/.pnpm 下 ${name}@* 的 DSH checkout（当前 ${dshRepo()}）`,
  ].join('\n')
}

/**
 * 解析单个包。
 * @param name - 包名。
 * @returns {{ dir: string, version: string, from: string }}
 */
function resolveOne(name) {
  const envKey = ENV_KEYS[name]
  const envValue = process.env[envKey]
  if (envValue && envValue.trim()) {
    const dir = normalizeEnvPath(envValue)
    const manifest = readPackage(dir)
    if (!manifest) {
      throw new Error(
        `[tests/deps] ${envKey}=${envValue} 指向的不是 ${name} 的包目录（缺 package.json）。\n` +
        `请把 ${envKey} 改成包含 package.json 的 ${name} 目录，或清空该变量改用自动解析。`,
      )
    }
    if (manifest.name && manifest.name !== name) {
      throw new Error(
        `[tests/deps] ${envKey}=${envValue} 解析到了 ${manifest.name}@${manifest.version}，` +
        `不是 ${name}。请修正 ${envKey}。`,
      )
    }
    return { dir, version: manifest.version, from: `env:${envKey}` }
  }

  const local = repoCandidate(name)
  if (local) return { ...local, from: 'repo:node_modules' }

  const candidates = dshCandidates(name).sort((a, b) => compareVersions(b.version, a.version))
  if (candidates.length) {
    return { dir: candidates[0].dir, version: candidates[0].version, from: 'dsh:.pnpm' }
  }

  throw new Error(
    `[tests/deps] 找不到 ${name}。\n${hintFor(name)}`,
  )
}

/**
 * 解析测试所需的全部依赖。
 * @returns {{ React, ReactDOMClient, ReactDOM, JSDOM, versions, paths }}
 */
export function resolveTestDeps() {
  let react = resolveOne('react')
  let reactDom = resolveOne('react-dom')
  const jsdom = resolveOne('jsdom')

  // react 与 react-dom 必须同主版本，否则 React 会抛 "Invalid hook call" 之类的假失败。
  if (majorOf(react.version) !== majorOf(reactDom.version)) {
    // 有若干 react 候选时，换一个与 react-dom 主版本一致的（自动解析选的是最高版本）。
    const compatible = dshCandidates('react')
      .filter((candidate) => majorOf(candidate.version) === majorOf(reactDom.version))
      .sort((a, b) => compareVersions(b.version, a.version))
    const envFixed = process.env[ENV_KEYS.react] || process.env[ENV_KEYS['react-dom']]
    if (compatible.length && !envFixed) {
      react = { dir: compatible[0].dir, version: compatible[0].version, from: 'dsh:.pnpm' }
    } else {
      throw new Error(
        `[tests/deps] react (${react.version} ← ${react.from}) 与 react-dom (${reactDom.version} ← ${reactDom.from}) ` +
        `主版本不一致，测试会跑出假的 hook 错误。\n` +
        `请用 ${ENV_KEYS.react} / ${ENV_KEYS['react-dom']} 指向同一主版本的两个包目录。`,
      )
    }
  }

  const requireFromRoot = createRequire(join(ROOT, 'package.json'))
  // 包目录在仓库外层，Node 会自己从包目录往上找依赖（.pnpm 布局下正好命中）。
  const React = requireFromRoot(react.dir)
  const ReactDOMClient = requireFromRoot(join(reactDom.dir, 'client.js'))
  const ReactDOM = requireFromRoot(reactDom.dir)
  const { JSDOM } = requireFromRoot(jsdom.dir)

  return {
    React,
    ReactDOMClient,
    ReactDOM,
    JSDOM,
    versions: {
      react: react.version,
      'react-dom': reactDom.version,
      jsdom: jsdom.version,
    },
    paths: {
      react: react.dir,
      'react-dom': reactDom.dir,
      jsdom: jsdom.dir,
    },
    sources: {
      react: react.from,
      'react-dom': reactDom.from,
      jsdom: jsdom.from,
    },
  }
}
