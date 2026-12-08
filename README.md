# HWP plugin

[한국어](README.ko.md)

HWP plugin: opens the HWP and HWPX documents of the project in rhwp-studio, the editor of [rhwp](https://github.com/edwardkim/rhwp), and saves them in their own format through the files sidecar. [docs/studio.md](docs/studio.md) describes how the plugin holds rhwp-studio and how to update it. The plugin format is defined in the soksak core specification (`docs/spec/plugins.md`).

```sh
make test                                   # tests
make check                                  # event source check and document check of the kit releases
make install                 # installation stage: locked dependencies and the exact Studio source
make run-studio                                 # build from the installed source directory or development symlink
make pack OUT=<folder> # packs the plugin into <folder>
make install-hooks                                  # once after cloning: check commit messages and records at commit time
```

`make check` runs the event source check and the document check of the kit that `package.json` pins. The application validates `plugin.json` and `diagnostics.json` when it installs the release, and the registry check compares the exposed names of the release with the declarations of each listed core.

The checklist is [docs/features.md](docs/features.md).

## Release

A push to `main` and a pull request run no workflow: a person runs the checks of `.github/workflows/ci.yml` with `gh workflow run ci.yml -R soksak-app/plugin-hwp --ref main`, and a release runs them through `release.yml`. A person starts a release after verifying it locally with `gh workflow run release.yml -R soksak-app/plugin-hwp --ref main`; the run runs the same checks, and the release gate of the kit releases the version that `package.json` declares only when the remote has no tag of it.
