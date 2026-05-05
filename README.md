# Sample OAuth App

This app is a standalone sample client for the OIDC/OAuth server in `D:\repos\oidc-auth`.

## Setup

1. Register a client on the auth server with redirect URI `http://localhost:3000/callback`.
2. Copy `.env.example` to `.env`.
3. Set `OIDC_CLIENT_ID` to the returned client ID.
4. Install dependencies with `pnpm install`.
5. Run `pnpm dev`.

## Notes

- The auth server currently uses public PKCE clients at the token endpoint.
- `client_secret` may be issued during registration, but this sample does not send it because the server does not enforce it.
- Tokens are kept in `HttpOnly` cookies by this sample backend.
