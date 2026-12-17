# Security policy

The harness binds fixture servers to 127.0.0.1 only and never requires
credentials. If you find a way to escape that boundary (SSRF via fixture
pages, path traversal through CLI flags, nonce forgery), report it as a
security issue rather than a public PR.

Contact: open a GitHub issue marked **do not publish details** until triaged,
or email the repository owner.

Scope: the harness (run.mjs, server.mjs, pages.mjs, driver.mjs, adapters/),
the CI workflows, and the published site. The servers under test are out of
scope — their own security is their authors' business.
