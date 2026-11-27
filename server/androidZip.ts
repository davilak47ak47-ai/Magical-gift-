import fs from 'node:fs/promises';
import path from 'node:path';
import zlib from 'node:zlib';

const CRC_TABLE = (() => {
  const table = new Uint32Array(256);
  for (let i = 0; i < 256; i += 1) {
    let c = i;
    for (let k = 0; k < 8; k += 1) {
      c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    }
    table[i] = c >>> 0;
  }
  return table;
})();

function crc32(buf: Buffer): number {
  let c = 0xffffffff;
  for (let i = 0; i < buf.length; i += 1) {
    c = CRC_TABLE[(c ^ buf[i]) & 0xff] ^ (c >>> 8);
  }
  return (c ^ 0xffffffff) >>> 0;
}

export interface ZipEntryInput {
  zipPath: string;
  data: Buffer;
}

export function buildZipBuffer(entries: ZipEntryInput[]): Buffer {
  const localChunks: Buffer[] = [];
  const centralChunks: Buffer[] = [];
  let offset = 0;

  for (const entry of entries) {
    const cleanPath = entry.zipPath.replace(/^\/+/, '');
    const nameBuf = Buffer.from(cleanPath, 'utf8');
    const uncompressed = entry.data;
    const compressed = zlib.deflateRawSync(uncompressed, { level: 6 });
    const crc = crc32(uncompressed);

    // Local File Header (30 bytes + filename)
    const localHeader = Buffer.alloc(30);
    localHeader.writeUInt32LE(0x04034b50, 0);
    localHeader.writeUInt16LE(20, 4); // version needed
    localHeader.writeUInt16LE(0x0800, 6); // UTF-8 filename flag
    localHeader.writeUInt16LE(8, 8); // deflate
    localHeader.writeUInt16LE(0, 10); // mod time
    localHeader.writeUInt16LE(0x5421, 12); // mod date
    localHeader.writeUInt32LE(crc, 14);
    localHeader.writeUInt32LE(compressed.length, 18);
    localHeader.writeUInt32LE(uncompressed.length, 22);
    localHeader.writeUInt16LE(nameBuf.length, 26);
    localHeader.writeUInt16LE(0, 28); // extra len

    localChunks.push(localHeader, nameBuf, compressed);

    // Central Directory Header (46 bytes + filename)
    const central = Buffer.alloc(46);
    central.writeUInt32LE(0x02014b50, 0);
    central.writeUInt16LE(20, 4); // made by
    central.writeUInt16LE(20, 6); // needed
    central.writeUInt16LE(0x0800, 8); // UTF-8
    central.writeUInt16LE(8, 10); // deflate
    central.writeUInt16LE(0, 12);
    central.writeUInt16LE(0x5421, 14);
    central.writeUInt32LE(crc, 16);
    central.writeUInt32LE(compressed.length, 20);
    central.writeUInt32LE(uncompressed.length, 24);
    central.writeUInt16LE(nameBuf.length, 28);
    central.writeUInt16LE(0, 30);
    central.writeUInt16LE(0, 32);
    central.writeUInt16LE(0, 34);
    central.writeUInt16LE(0, 36);
    central.writeUInt32LE(0, 38);
    central.writeUInt32LE(offset, 42);

    centralChunks.push(central, nameBuf);
    offset += localHeader.length + nameBuf.length + compressed.length;
  }

  const centralDirBuf = Buffer.concat(centralChunks);
  const eocd = Buffer.alloc(22);
  eocd.writeUInt32LE(0x06054b50, 0);
  eocd.writeUInt16LE(0, 4);
  eocd.writeUInt16LE(0, 6);
  eocd.writeUInt16LE(entries.length, 8);
  eocd.writeUInt16LE(entries.length, 10);
  eocd.writeUInt32LE(centralDirBuf.length, 12);
  eocd.writeUInt32LE(offset, 16);
  eocd.writeUInt16LE(0, 20);

  return Buffer.concat([...localChunks, centralDirBuf, eocd]);
}

async function collectFilesRecursively(
  baseDir: string,
  zipPrefix: string,
  ignoreNames = new Set(['node_modules', '.gradle', 'build', '.git', 'data']),
): Promise<ZipEntryInput[]> {
  const out: ZipEntryInput[] = [];
  let items: string[] = [];
  try {
    items = await fs.readdir(baseDir);
  } catch {
    return out;
  }

  for (const name of items) {
    if (ignoreNames.has(name)) continue;
    const full = path.join(baseDir, name);
    const zipTarget = zipPrefix ? `${zipPrefix}/${name}` : name;
    const st = await fs.stat(full).catch(() => null);
    if (!st) continue;
    if (st.isDirectory()) {
      const children = await collectFilesRecursively(full, zipTarget, ignoreNames);
      out.push(...children);
    } else if (st.isFile() && st.size <= 25 * 1024 * 1024) {
      const data = await fs.readFile(full);
      out.push({ zipPath: zipTarget, data });
    }
  }
  return out;
}

export async function createAndroidStudioZipBundle(options: {
  rootDir: string;
  appName?: string;
  packageId?: string;
}): Promise<{ buffer: Buffer; entryCount: number }> {
  const cleanAppName =
    (options.appName || 'Moja – The Magical Gift').replace(/[<>&"']/g, '').trim().slice(0, 48) ||
    'Moja Magical Gift';
  const cleanPkgId =
    options.packageId && /^[a-z][a-z0-9_]*(\.[a-z0-9_]+)+$/i.test(options.packageId.trim())
      ? options.packageId.trim()
      : 'com.mojaapp.magicalgift';

  const entries: ZipEntryInput[] = [];

  const rootFiles = [
    'package.json',
    'capacitor.config.ts',
    'ANDROID_BUILD_GUIDE.md',
    'tsconfig.json',
    'vite.config.ts',
    'index.html',
  ];

  for (const rel of rootFiles) {
    const abs = path.join(options.rootDir, rel);
    const data = await fs.readFile(abs).catch(() => null);
    if (!data) continue;
    if (rel === 'capacitor.config.ts') {
      const updated = data
        .toString('utf8')
        .replace(/appId:\s*'[^']*'/, `appId: '${cleanPkgId}'`)
        .replace(/appName:\s*'[^']*'/, `appName: '${cleanAppName}'`);
      entries.push({ zipPath: rel, data: Buffer.from(updated, 'utf8') });
    } else {
      entries.push({ zipPath: rel, data });
    }
  }

  const dirs = ['android', 'src', 'public', '.github'];
  for (const dir of dirs) {
    const absDir = path.join(options.rootDir, dir);
    const collected = await collectFilesRecursively(absDir, dir);
    for (const file of collected) {
      if (file.zipPath === 'android/app/src/main/res/values/strings.xml') {
        const xml = file.data
          .toString('utf8')
          .replace(/<string name="app_name">[^<]*<\/string>/, `<string name="app_name">${cleanAppName}</string>`)
          .replace(/<string name="title_activity_main">[^<]*<\/string>/, `<string name="title_activity_main">${cleanAppName}</string>`);
        entries.push({ zipPath: file.zipPath, data: Buffer.from(xml, 'utf8') });
      } else if (file.zipPath === 'android/app/build.gradle') {
        const gradle = file.data
          .toString('utf8')
          .replace(/applicationId\s+"[^"]*"/, `applicationId "${cleanPkgId}"`);
        entries.push({ zipPath: file.zipPath, data: Buffer.from(gradle, 'utf8') });
      } else {
        entries.push(file);
      }
    }
  }

  return {
    buffer: buildZipBuffer(entries),
    entryCount: entries.length,
  };
}
