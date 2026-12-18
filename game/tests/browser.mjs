import { chromium } from 'playwright'
import { existsSync, globSync } from 'node:fs'
const cached = globSync(
  process.env.HOME + '/Library/Caches/ms-playwright/chromium_headless_shell-*/*/chrome-headless-shell',
).at(-1)
export const launch = () =>
  chromium.launch({
    headless: true,
    ...(!existsSync(chromium.executablePath()) && cached ? { executablePath: cached } : {}),
    args: [
      '--single-process',
      '--no-zygote',
      '--in-process-gpu',
      '--enable-unsafe-swiftshader',
      '--use-angle=swiftshader-webgl',
      '--enable-gpu',
      '--ignore-gpu-blocklist',
      '--use-gl=angle',
      '--enable-webgl',
    ],
  })
