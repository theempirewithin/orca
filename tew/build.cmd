@echo off
rem Builds the fork as an unpacked app: dist\win-unpacked\Orca.exe
cd /d "%~dp0.."
call tew\env.cmd
call pnpm install --frozen-lockfile || exit /b 1
call pnpm -C mobile install --frozen-lockfile || exit /b 1
call pnpm run typecheck || exit /b 1
call pnpm run build:release || exit /b 1
call node config/scripts/native-build/node-addons/ensure-native-runtime.mjs --runtime=electron || exit /b 1
call pnpm exec electron-builder --config config/electron-builder.config.cjs --win --dir --publish never || exit /b 1
