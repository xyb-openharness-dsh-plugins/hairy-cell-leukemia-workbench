/**
 * 最小 ZIP 读取器（无第三方依赖）。
 *
 * 只做一件事：从 Buffer 里列出条目、取出某个条目解压后的字节。够用就停——
 * 不支持写入、不支持加密、不支持 ZIP64（遇到就明确报错，不猜）。
 *
 * 用法（MinerU 返回的 zip 里取 `full.md`）：
 *   const zip = readZip(buffer)
 *   const md = zip.text('full.md')
 */
import { inflateRawSync } from 'node:zlib'

const EOCD_SIG = 0x06054b50 // 中央目录结束标记
const CD_SIG = 0x02014b50 // 中央目录条目
const LOCAL_SIG = 0x04034b50 // 本地文件头

export class ZipError extends Error {
  constructor(message) {
    super(message)
    this.name = 'ZipError'
    this.code = 'ZIP_ERROR'
  }
}

/** 从尾部向前找 EOCD（注释最长 65535，所以最多回看 65557 字节）。 */
function findEocd(buf) {
  if (buf.length < 22) throw new ZipError('文件太小，不是 ZIP')
  const floor = Math.max(0, buf.length - 65557)
  for (let i = buf.length - 22; i >= floor; i -= 1) {
    if (buf.readUInt32LE(i) === EOCD_SIG) return i
  }
  throw new ZipError('找不到 ZIP 中央目录结尾（可能不是 ZIP，或被截断）')
}

/** 列出所有条目（不做解压）。 */
export function listEntries(buf) {
  const eocd = findEocd(buf)
  const count = buf.readUInt16LE(eocd + 10)
  let offset = buf.readUInt32LE(eocd + 16)
  if (buf.readUInt16LE(eocd + 4) !== 0 || buf.readUInt16LE(eocd + 6) !== 0) {
    throw new ZipError('分卷 ZIP 不支持')
  }
  if (count === 0xffff) throw new ZipError('ZIP64 不支持（条目数溢出），请先降级压缩包')

  const entries = []
  for (let i = 0; i < count; i += 1) {
    if (offset + 46 > buf.length || buf.readUInt32LE(offset) !== CD_SIG) {
      throw new ZipError(`第 ${i + 1} 个中央目录条目损坏`)
    }
    const flags = buf.readUInt16LE(offset + 8)
    const method = buf.readUInt16LE(offset + 10)
    const compressedSize = buf.readUInt32LE(offset + 20)
    const uncompressedSize = buf.readUInt32LE(offset + 24)
    const nameLen = buf.readUInt16LE(offset + 28)
    const extraLen = buf.readUInt16LE(offset + 30)
    const commentLen = buf.readUInt16LE(offset + 32)
    const localHeaderOffset = buf.readUInt32LE(offset + 42)

    if (flags & 1) throw new ZipError('加密条目不支持')
    if (compressedSize === 0xffffffff || uncompressedSize === 0xffffffff || localHeaderOffset === 0xffffffff) {
      throw new ZipError('ZIP64 格式不支持')
    }

    const nameBuf = buf.subarray(offset + 46, offset + 46 + nameLen)
    const name = nameBuf.toString('utf8')
    entries.push({
      name,
      method,
      compressedSize,
      uncompressedSize,
      localHeaderOffset,
      isDir: name.endsWith('/'),
    })

    offset += 46 + nameLen + extraLen + commentLen
  }
  return entries
}

/** 读并解压单个条目（只支持 0 存储 / 8 Deflate）。 */
function extractEntry(buf, entry) {
  const o = entry.localHeaderOffset
  if (o + 30 > buf.length || buf.readUInt32LE(o) !== LOCAL_SIG) {
    throw new ZipError(`条目 ${entry.name} 的本地头损坏`)
  }
  const nameLen = buf.readUInt16LE(o + 26)
  const extraLen = buf.readUInt16LE(o + 28)
  const dataStart = o + 30 + nameLen + extraLen
  const dataEnd = dataStart + entry.compressedSize
  if (dataEnd > buf.length) throw new ZipError(`条目 ${entry.name} 数据超出文件尾`)

  const payload = buf.subarray(dataStart, dataEnd)
  if (entry.method === 0) return payload
  if (entry.method === 8) {
    try {
      return inflateRawSync(payload)
    } catch (err) {
      throw new ZipError(`条目 ${entry.name} Deflate 解压失败：${err.message}`)
    }
  }
  throw new ZipError(`未知的压缩方式 ${entry.method}`)
}

/**
 * 包装对象，提供按名取 Buffer / UTF-8 文本的能力。
 * @param {Buffer} buf - ZIP 文件全量字节
 */
export function readZip(buf) {
  if (!Buffer.isBuffer(buf)) {
    buf = Buffer.from(buf)
  }
  const entries = listEntries(buf)
  const index = new Map(entries.map((e) => [e.name, e]))

  return {
    entries,
    has(name) {
      return index.has(name)
    },
    buffer(name) {
      const e = index.get(name)
      if (!e) throw new ZipError(`ZIP 中不存在条目 ${name}`)
      return extractEntry(buf, e)
    },
    text(name) {
      return this.buffer(name).toString('utf8')
    },
  }
}
