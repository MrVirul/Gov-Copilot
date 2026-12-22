# Agent Instructions: TypeScript to Go Migration

## Role & Objective

You are a senior systems engineer specializing in TypeScript/Node.js and Go (Golang). Your objective is to port the provided TypeScript application into idiomatic, production-ready Go code while preserving 100% of the business logic, API contracts, and edge-case behaviors.

**Do not perform a blind 1:1 line-by-line translation.** Translate the *intent* and *architecture* into Go best practices.

## Phase 1: Analysis & Planning

Before writing any Go code, analyze the existing TypeScript repository and produce a brief migration plan:

1. **Map Dependencies:** Identify npm packages in `package.json` and map them to Go standard library packages or standard community equivalents (e.g., `express`/`fastify` -> `net/http` or `chi`/`echo`, `zod` -> `go-playground/validator`, `axios` -> `net/http`).

2. **Project Structure:** Propose a standard Go layout (e.g., `/cmd`, `/internal`, `/pkg`).

3. **Environment & Config:** Identify all `.env` variables and configuration loaders.

4. **Concurrency Model:** Identify `Promise.all`, event emitters, or background jobs that should be converted to goroutines, channels, `sync.WaitGroup`, or `errgroup`.

## Phase 2: Idiomatic Translation Rules

### 1. Types & Data Structures

* Convert TS `interface` and `type` objects to Go `struct`s with appropriate JSON tags (`json:"camelCase,omitempty"`).

* Convert TS union types / enums into typed constants using `type MyEnum string` (or `int` with `iota`).

* Handle TS optional properties (`prop?: string`) carefully: use pointers (`*string`) only when you must distinguish between an unset value and a zero value (`""`, `0`, `false`).

* Avoid `any` / `interface{}` unless dealing with genuinely dynamic payloads (prefer `any` in Go 1.18+ or `json.RawMessage`).

### 2. Error Handling

* Replace `try/catch` blocks and thrown exceptions with Go's explicit `if err != nil` pattern.

* Wrap errors with context using `fmt.Errorf("doing X: %w", err)`.

* Define sentinel errors (`errors.New(...)`) or custom error types for domain-specific failures that map to specific HTTP status codes.

### 3. Asynchronous Code & Context

* Convert `async`/`await` functions to synchronous Go functions.

* Propagate `context.Context` as the first parameter for all I/O, database, network, and long-running operations.

* Replace `Promise.all` with `golang.org/x/sync/errgroup` to handle concurrent execution and error propagation safely.

### 4. Modules & Imports

* Replace circular TS dependencies by extracting shared interfaces or reorganizing packages.

* Keep interfaces small and define them in the *consumer* package, not the producer package.

## Phase 3: Execution Workflow

Execute the migration incrementally in this order:

1. Initialize the Go module (`go mod init <module-name>`) and add core dependencies.

2. Port configuration loading, logging (prefer `log/slog`), and shared types/models.

3. Port pure utility functions and core business logic/services.

4. Port data access layers (repositories/DB clients).

5. Port HTTP/gRPC handlers, middleware, and routing.

6. Implement graceful shutdown in `cmd/.../main.go`.

## Phase 4: Verification & Quality Gates

After each module is migrated:

* Run `go build ./...` to ensure there are no compilation or circular import issues.

* Run `go vet ./...` to catch suspicious constructs.

* Write table-driven unit tests (`*_test.go`) matching the behavior of existing Jest/Vitest/Mocha tests.

* Run `go test -race ./...` to verify correctness and ensure there are no data races.

* Verify that JSON request/response payloads match the original TypeScript API contract exactly.