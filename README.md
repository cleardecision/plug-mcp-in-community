# Plug MCP In — Community Edition

A small, dependency-free, read-only MCP filesystem server for AI-assisted development. This initial community release extracts and adapts the filesystem extension from Plug MCP In, part of the broader STRATOS research and development ecosystem.

## What it does

- Exposes `list_directory` and `read_file` over MCP stdio.
- Restricts relative paths to an explicitly selected directory, rejecting hidden paths, selected private file types and symbolic links.
- Bounds directory listings to 500 entries and file reads to 128 KiB.
- Provides no write, delete, terminal or network tools.

## Quick start

Requires Node.js 22+. Clone this public repository and run:

```sh
npm test
node server.mjs /absolute/path/to/a/dedicated-safe-workspace
```

The server expects newline-delimited MCP JSON-RPC on standard input and writes responses to standard output. Configure an MCP-compatible client with a local stdio server, for example:

```json
{
  "mcpServers": {
    "plug-community": {
      "command": "node",
      "args": ["/absolute/path/to/plug-mcp-in-community/server.mjs", "/absolute/path/to/a/dedicated-safe-workspace"]
    }
  }
}
```

## Security scope

Read-only does not mean safe to expose arbitrary data. Select a dedicated workspace with no secrets. Path checks are application-level safeguards, not operating-system isolation; they cannot guarantee protection against concurrent modifications, hard links or every form of sensitive file. Run with least privilege. Do not expose this server to untrusted clients.

## Roadmap

Improve cross-platform testing, protocol compatibility and developer documentation. Community feedback and substantive pull requests are welcome.

This is an initial release, not the complete Plug MCP In studio or STRATOS platform. No external adoption or download metrics are claimed.

## License

MIT — see LICENSE.
