# Publishing a New Version

Step-by-step guide for releasing an update to the LikeLoveHate plugin.

## Prerequisites (One-Time Setup)

1. **Enable GitHub Pages** on your repo:
   - Go to **Settings → Pages**
   - Under **Source**, select **"Deploy from a branch"**
   - Set branch to `gh-pages` / `/ (root)` and save
   - *(The `gh-pages` branch is created automatically on your first release)*

2. Verify the repository URL is `https://github.com/DrBiznes/jellyfin-likelovehate`

---

## Release Steps

### 1. Bump the version

Edit `build.yaml` in the repo root and update the version number:

```yaml
version: "1.1.0.0"   # ← change this
```

Set `Version`, `AssemblyVersion` and `FileVersion` in `Jellyfin.Plugin.LikeLoveHate/Jellyfin.Plugin.LikeLoveHate.csproj` to the same number. Add the release notes to the `changelog` field of `build.yaml`.

### 2. Commit and push

```bash
git add -A
git commit -m "Bump version to 1.1.0.0"
git push origin master
```

Wait for the **Build Plugin** workflow to pass (green check on GitHub).

### 3. Create a GitHub Release

1. Go to your repo → **Releases** → **Draft a new release**
2. Click **Choose a tag** → type `v1.1.0.0` → **Create new tag on publish**
3. Set the **Release title** to `v1.1.0.0`
4. Copy this version's notes from the `changelog` field of `build.yaml` into the release notes. The catalog shows the release notes, not `build.yaml`
5. Click **Publish release**

### 4. Wait for the workflow

The **Publish Plugin** workflow will automatically:
- Build the plugin in Release mode
- Zip the DLL
- Generate the MD5 checksum
- Upload the `.zip` to your release
- Add the version to `manifest.json` on GitHub Pages, keeping earlier versions

You can monitor progress in the **Actions** tab.

### 5. Verify

After the workflow completes, confirm:

- The `.zip` file appears in your release assets
- The manifest is live at:
  ```
  https://jamino.me/jellyfin-likelovehate/manifest.json
  ```

Users with your repo added will see the update in their Jellyfin plugin catalog.

Each version in the manifest keeps its own `targetAbi`, so an older server is still offered the last version that runs on it. When moving to a new Jellyfin version, raise `targetAbi` in `build.yaml` before releasing. Keep earlier releases and their zips on GitHub: the manifest links to them.

---

## Quick Reference

| What | Where |
|------|-------|
| Version number | `build.yaml` → `version` field |
| Target Jellyfin version | `build.yaml` → `targetAbi` field |
| Workflow files | `.github/workflows/build.yaml` and `publish.yaml` |
| Manifest URL | `https://jamino.me/jellyfin-likelovehate/manifest.json` |
| Plugin GUID | `a7b3c1d2-4e5f-6789-abcd-ef0123456789` |
