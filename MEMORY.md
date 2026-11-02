# Memory

## mdastic migration

- Branch `mdastic` replaces remark/unified with mdastic. Decided 2026-11-02: breaking major release, remark deps and remark APIs removed, public types from mdastic.
- Needs mdastic 0.3.4 (unreleased local fixes: error `url`, range `place`, `sideEffects: false`) before release. Bump safe-mdx to `^0.3.4`.
- Next: update holocron (`/Users/morse/Documents/GitHub/holocron`) to the new major and replace remark there with mdastic.
