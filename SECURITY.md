# Security Policy

## Supported Versions

| Version | Supported          |
| ------- | ------------------ |
| latest  | :white_check_mark: |

## Security Architecture

Natspaper implements defense-in-depth with multiple security layers:

### Content Security Policy (CSP)

All pages are served with a hash-based Content Security Policy, set as a
response header in `vercel.json` (the authoritative value; abridged here):

```
default-src 'self';
script-src 'sha256-…' … 'self' https://giscus.app https://va.vercel-scripts.com;
style-src 'unsafe-inline' 'self' https://fonts.googleapis.com https://giscus.app;
img-src 'self' data: https:;
font-src 'self' data: https://fonts.gstatic.com;
connect-src 'self' https://giscus.app https://va.vercel-scripts.com https://vitals.vercel-insights.com;
frame-src https://giscus.app;
object-src 'none';
frame-ancestors 'none';
base-uri 'self';
form-action 'self';
```

**`script-src` has no `'unsafe-inline'`, `'unsafe-eval'`, `'wasm-unsafe-eval'`
or `data:`.** Inline scripts run only if their SHA-256 hash is listed:

- `scripts/generate-csp-hashes.js` runs after `astro build`, hashes every
  inline script the browser can execute (classic, `module`, `importmap`,
  `speculationrules`) and rewrites the header in `vercel.json`.
- Data blocks such as `<script type="application/ld+json">` are **not**
  hashed: browsers never execute them and CSP does not apply to them. (Hashing
  them grew the header with every new post.)
- The build fails if the policy exceeds a 4 KB budget, or if an inline
  `type="module"` script appears (Astro's ClientRouter would need `data:`).
- CI and the production deploy fail if the committed `vercel.json` differs
  from what the build generates, so stale hashes can never ship.
- Prefer bundled `<script>` tags (emitted as external `/_astro/*.js` files,
  covered by `'self'`) over `is:inline`; reserve `is:inline` for code that
  must run before first paint (e.g. theme detection).

`style-src` keeps `'unsafe-inline'` deliberately: Astro's View Transitions
router injects `<style>` elements at runtime whose contents cannot be
precomputed, and any hash in the directive would make browsers ignore
`'unsafe-inline'` (CSP Level 3).

### Security Headers

| Header                      | Value                                          | Purpose                               |
| --------------------------- | ---------------------------------------------- | ------------------------------------- |
| `X-Frame-Options`           | `DENY`                                         | Prevents clickjacking attacks         |
| `X-Content-Type-Options`    | `nosniff`                                      | Prevents MIME-sniffing attacks        |
| `Strict-Transport-Security` | `max-age=63072000; includeSubDomains; preload` | Enforces HTTPS for 2 years            |
| `Referrer-Policy`           | `strict-origin-when-cross-origin`              | Controls referrer information leakage |
| `Permissions-Policy`        | `camera=(), microphone=(), geolocation=()`     | Disables sensitive browser features   |

### Transport Security (RFC 6797 HSTS)

Natspaper strictly enforces HTTP Strict Transport Security:

- **Header**: `Strict-Transport-Security: max-age=63072000; includeSubDomains; preload`
- **Duration**: 2 Years (`63,072,000` seconds)
- **Subdomain Protection**: Applied to all subdomains via `includeSubDomains`
- **Preload Status**: Configured for the global browser preload registry (`hstspreload.org`)
- **Transport**: All plaintext HTTP traffic is permanently redirected to HTTPS (301) at the edge before any content is transferred.

### External Resources

| Resource         | Source                          | Security                                                                                        |
| ---------------- | ------------------------------- | ----------------------------------------------------------------------------------------------- |
| Giscus Comments  | `https://giscus.app`            | Isolated iframe; origin pinned by CSP (no SRI: `client.js` is unversioned and updated in place) |
| Vercel Analytics | `https://va.vercel-scripts.com` | Script-src hash verified                                                                        |
| MathML Equations | Native Browser Engine           | Zero external fonts or stylesheets                                                              |

### Input Handling

- **Static Site Generation**: All content is pre-rendered at build time
- **No Server-Side Processing**: No user input reaches the server
- **Markdown Sanitization**: User content in markdown is sanitized by Astro
- **Third-Party Isolation**: Comments are handled by Giscus in an isolated iframe

## Dependency Security

We maintain a secure dependency chain through:

1. **Regular Audits**: `pnpm audit` is run in CI/CD pipeline
2. **Lockfile Integrity**: `pnpm-lock.yaml` ensures reproducible builds
3. **Minimal Dependencies**: We limit runtime dependencies to reduce attack surface

## Reporting a Vulnerability

If you discover a security vulnerability, please report it responsibly:

1. **Do NOT** create a public GitHub issue
2. **Report privately** through [GitHub Security Advisories](https://github.com/NikaNats/Natspaper/security/advisories/new)
3. **Include**:
   - Description of the vulnerability
   - Steps to reproduce
   - Potential impact
   - Any suggested fixes

### Response Timeline

| Stage               | Timeline              |
| ------------------- | --------------------- |
| Initial Response    | 48 hours              |
| Triage & Assessment | 5 business days       |
| Fix Development     | Based on severity     |
| Public Disclosure   | After fix is deployed |

### What to Expect

- We will acknowledge receipt of your report
- We will investigate and keep you informed of our progress
- We will credit you (if desired) in our security advisories
- We will not take legal action against good-faith security researchers

## Security Best Practices for Contributors

When contributing to this project:

1. **Never commit secrets**: Use environment variables for sensitive data
2. **Review dependencies**: Check for known vulnerabilities before adding new packages
3. **Sanitize output**: Always escape user-provided content in templates
4. **Keep CSP strict**: Avoid adding `unsafe-eval` or wildcard sources
5. **Update SRI hashes**: When updating external scripts, regenerate integrity hashes

## Verification

You can verify our security configuration:

```bash
# Check for dependency vulnerabilities
pnpm audit

# Verify build integrity
pnpm build

# Run security-focused tests
pnpm test:run
```

---

_This security policy is reviewed and updated quarterly._
