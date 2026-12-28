# MCOimg decoder and canvas painter

These TypeScript files are a subset of [MeshMonitor at c75739e0](https://github.com/Yeraze/meshmonitor/tree/c75739e0c52c87a5d38d8197ea55354518b056fa/src/utils/mcoImage).
The source paths below that directory match this directory. Only the trailing blank lines in three v3 files were removed. Only the decoder, palette, caption and painting dependencies are included.
Beacon owns detection, caching, preferences and UI. Loading the codec requires no third-party service.

The [notices](../../public/mcoimg-licenses.txt) ship with the built site. Keep the inline notices when updating.
The TypeScript project below builds declarations for the application with the upstream array-indexing assumptions.
The application retains its own strict compiler settings.

When updating, replace each file from one reviewed revision. Check transitive imports, decode limits and the licence files before changing the pin.
Normalize trailing blank lines and run `git diff --check`. Run `npm run build`, `npm run lint` and `npm test`, including the interoperability fixtures in `tests/fixtures`.
