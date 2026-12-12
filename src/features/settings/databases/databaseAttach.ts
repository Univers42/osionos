/* ************************************************************************** */
/*                                                                            */
/*                                                        :::      ::::::::   */
/*   databaseAttach.ts                                  :+:      :+:    :+:   */
/*                                                    +:+ +:+         +:+     */
/*   By: dlesieur <dlesieur@student.42.fr>          +#+  +:+       +#+        */
/*                                                +#+#+#+#+#+   +#+           */
/*   Created: 2026/12/06 00:00:00 by dlesieur          #+#    #+#             */
/*   Updated: 2026/12/06 00:00:00 by dlesieur         ###   ########.fr       */
/*                                                                            */
/* ************************************************************************** */

// The pure half of Settings → Databases (H6, ADR 0089 RM22): what the form offers,
// what it refuses before a round trip, and how the bridge's answers read. The bridge
// (scripts/bridge-databases-attach.mjs) re-checks every rule; this copy only saves
// the user a request that is bound to fail.

export interface H6Engine {
  id: string;
  label: string;
  placeholder: string;
}

/** The bridge's allowlist (H6_ENGINES), in its order. */
export const H6_ENGINES: readonly H6Engine[] = [
  { id: "postgresql", label: "PostgreSQL", placeholder: "postgresql://user:password@host:5432/db" },
  { id: "cockroachdb", label: "CockroachDB", placeholder: "postgresql://user:password@host:26257/db" },
  { id: "mysql", label: "MySQL", placeholder: "mysql://user:password@host:3306/db" },
  { id: "mariadb", label: "MariaDB", placeholder: "mysql://user:password@host:3306/db" },
  { id: "mssql", label: "SQL Server", placeholder: "sqlserver://user:password@host:1433;database=db" },
  { id: "redis", label: "Redis", placeholder: "redis://user:password@host:6379" },
  { id: "dynamodb", label: "DynamoDB", placeholder: "dynamodb://access-key:secret@region" },
];

/** What ASAP Local's bundled router attaches (apps/osionos-electron desktop-mounts.js ENGINES). */
export const LOCAL_ENGINES: readonly H6Engine[] = [
  { id: "postgresql", label: "PostgreSQL", placeholder: "postgresql://user:password@localhost:5432/db" },
  { id: "mysql", label: "MySQL", placeholder: "mysql://user:password@localhost:3306/db" },
  { id: "mariadb", label: "MariaDB", placeholder: "mysql://user:password@localhost:3306/db" },
  { id: "mssql", label: "SQL Server", placeholder: "sqlserver://user:password@localhost:1433;database=db" },
  { id: "mongodb", label: "MongoDB", placeholder: "mongodb://user:password@localhost:27017/db" },
  { id: "redis", label: "Redis", placeholder: "redis://localhost:6379" },
  { id: "sqlite", label: "SQLite file", placeholder: "/absolute/path/to/data.db" },
];

/** What the external plane drops (ADR 0089 RM4/RM8), shown before the user submits. */
export const REFUSED_DESTINATIONS: readonly string[] = [
  "localhost and 127.0.0.0/8",
  "Private networks 10.0.0.0/8, 172.16.0.0/12, 192.168.0.0/16",
  "Link-local 169.254.0.0/16 (cloud metadata)",
  "Carrier-grade NAT and Tailscale 100.64.0.0/10",
  "Private and link-local IPv6 (::1, fc00::/7, fe80::/10)",
];

export const NAME_MAX = 80;
export const DSN_MAX = 2048;

export interface AttachInput {
  engine: string;
  name: string;
  dsn: string;
}

export function attachWaitMessage(isDesktop: boolean): string {
  return isDesktop
    ? "Waiting for your confirmation. A dialog from ASAP asks you to allow this database; it can open behind other windows."
    : "Still attaching…";
}

/** The first problem with the form, or null when the bridge may be asked. */
export function validateAttachInput({ engine, name, dsn }: AttachInput, engines: readonly H6Engine[] = H6_ENGINES): string | null {
  if (!engines.some((candidate) => candidate.id === engine)) return "Pick an engine from the list.";
  const trimmedName = name.trim();
  if (!trimmedName) return "Give the database a name.";
  if (trimmedName.length > NAME_MAX) return `The name is longer than ${NAME_MAX} characters.`;
  const trimmedDsn = dsn.trim();
  if (!trimmedDsn) return "Paste the connection string.";
  if (trimmedDsn.length > DSN_MAX) return `The connection string is longer than ${DSN_MAX} characters.`;
  if (engine === "redis" && !/^rediss?:\/\//i.test(trimmedDsn)) return "A Redis connection string starts with redis:// or rediss://.";
  return null;
}

export interface AttachedDatabase {
  id: string;
  engine: string;
  name: string;
  createdAt?: string;
}

/** The list answer, keeping only the fields the panel shows: nothing else is trusted to render. */
export function parseAttachedDatabases(body: unknown): AttachedDatabase[] {
  const rows = (body as { databases?: unknown } | null)?.databases;
  if (!Array.isArray(rows)) return [];
  return rows.flatMap((row: unknown) => {
    const { id, engine, name, createdAt } = (row ?? {}) as Record<string, unknown>;
    if (typeof id !== "string" || typeof engine !== "string" || typeof name !== "string") return [];
    return [{ id, engine, name, ...(typeof createdAt === "string" ? { createdAt } : {}) }];
  });
}

export interface ProbeResult {
  ok: boolean;
  ms: number;
  class?: "timeout" | "refused" | "unreachable";
}

export function probeLabel(result: ProbeResult): string {
  if (result.ok) return `Connected in ${result.ms} ms.`;
  if (result.class === "timeout") return "The database did not answer within 5 seconds.";
  if (result.class === "unreachable") return "The database is unreachable from the external plane.";
  return "The connection was refused.";
}

export const engineLabel = (id: string): string => [...H6_ENGINES, ...LOCAL_ENGINES].find((engine) => engine.id === id)?.label ?? id;
