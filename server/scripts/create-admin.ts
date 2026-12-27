// Create (or reset) a contributor account with the admin role.
//
// Run interactively:  npm run create-admin
// Or non-interactively: ADMIN_USERNAME=ada ADMIN_PASSWORD='...' npm run create-admin
//
// This is the supported way to get a real login at /admin without sharing the
// break-glass API_ADMIN_TOKEN.

import { PrismaClient } from '@prisma/client';
import { createInterface } from 'node:readline/promises';
import { hashPassword } from '../src/lib/password.js';

const prisma = new PrismaClient();

function askHidden(query: string): Promise<string> {
  return new Promise((resolve, reject) => {
    if (!process.stdin.isTTY) {
      reject(new Error('No interactive terminal; set ADMIN_USERNAME and ADMIN_PASSWORD instead'));
      return;
    }

    const stdin = process.stdin;
    stdin.setRawMode(true);
    stdin.resume();
    stdin.setEncoding('utf8');
    process.stdout.write(query);

    let value = '';
    const onData = (chunk: string) => {
      for (const char of chunk) {
        if (char === '\r' || char === '\n') {
          stdin.setRawMode(false);
          stdin.pause();
          stdin.off('data', onData);
          process.stdout.write('\n');
          resolve(value);
          return;
        }
        if (char === '\u0003') {
          stdin.setRawMode(false);
          process.stdout.write('\n');
          process.exit(1);
        }
        if (char === '\u007f' || char === '\b') value = value.slice(0, -1);
        else value += char;
      }
    };
    stdin.on('data', onData);
  });
}

async function main(): Promise<void> {
  const rl = createInterface({ input: process.stdin, output: process.stdout });
  const username = (
    process.env.ADMIN_USERNAME ?? (await rl.question('Admin username: '))
  )
    .toLowerCase()
    .trim();
  rl.close();

  if (!/^[a-z0-9][a-z0-9-]{1,29}$/.test(username)) {
    throw new Error('Username must be 2–30 lowercase letters, numbers, or hyphens');
  }

  let password = process.env.ADMIN_PASSWORD;
  if (!password) {
    if (!process.stdin.isTTY) {
      throw new Error('No interactive terminal; set ADMIN_PASSWORD instead');
    }
    password = await askHidden('Password (min 8 characters, not shown): ');
  }

  if (password.length < 8) throw new Error('Password must be at least 8 characters');

  const existing = await prisma.contributor.findUnique({ where: { username } });

  const contributor = existing
    ? await prisma.contributor.update({
        where: { id: existing.id },
        data: { passwordHash: hashPassword(password), role: 'admin' },
        select: { id: true, username: true, role: true },
      })
    : await prisma.contributor.create({
        data: {
          name: username,
          username,
          passwordHash: hashPassword(password),
          role: 'admin',
        },
        select: { id: true, username: true, role: true },
      });

  console.log(
    `${existing ? 'Updated' : 'Created'} admin account @${contributor.username} (${contributor.role}).`,
  );
  console.log('Sign in at /admin with this account. The API_ADMIN_TOKEN is now only break-glass.');
}

main()
  .catch((error) => {
    console.error(error instanceof Error ? error.message : error);
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
  });