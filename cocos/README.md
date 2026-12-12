# Cocos game client

This directory contains the Cocos Creator 3.8.8 + TypeScript game client.

- Engine: Cocos Creator 3.8.8 (3.8 LTS)
- Template: official 2D empty project, completed with the Creator 3.8 project manifest
- Existing root HTML/JavaScript game: retained as the mechanics and balance sandbox
- Generated directories such as `library`, `temp`, `local`, `build`, and `native` are not committed

The project currently contains:

- [A0 technical spike](./A0_SETUP.md): combat, input, pooling and build-chain validation
- [A1 vertical slice](./A1_VERTICAL_SLICE.md): architecture and the current expedition flow, with R01-R05 work tracked in [DELEGATION_PLAN.md](./DELEGATION_PLAN.md)

Open the project with Creator 3.8.8:

```powershell
& 'D:\cocos-creator\Creator\3.8.8\CocosCreator.exe' --project 'E:\codex\game\ember-echoes\cocos'
```

Open `assets/scenes/Main.scene` and use Preview. From the repository root, `npm run build:cocos` invokes Creator's Web Desktop build and copies the result to `dist/cocos-preview/`. Set `COCOS_PLATFORM=web-mobile` to build the narrow-screen target into `dist/cocos-preview-web-mobile/`. The command requires Creator 3.8.8 and the `COCOS_CREATOR` environment variable when it is installed outside the documented path. The UI is assembled by the Cocos adapter, while combat and run rules remain in pure TypeScript under `assets/scripts/core`.
