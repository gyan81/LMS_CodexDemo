import json
import os
import subprocess
import sys


def select_rows(query):
    env = {
        **os.environ,
        "PGCLIENTENCODING": "UTF8",
        "PGCONNECT_TIMEOUT": "5",
        "PGOPTIONS": (
            "-c search_path=pg_catalog -c statement_timeout=10000 "
            "-c default_transaction_read_only=on -c standard_conforming_strings=on"
        ),
    }
    completed = subprocess.run(
        [
            env.get("POSTGRES_MCP_PSQL", "psql"),
            "-XwqAt",
            "--set=ON_ERROR_STOP=1",
            "--command",
            f"SELECT coalesce(json_agg(t), '[]'::json) FROM ({query}) AS t",
        ],
        env=env,
        capture_output=True,
        encoding="utf-8",
        errors="replace",
        timeout=20,
    )
    if completed.returncode:
        raise RuntimeError(completed.stderr.strip() or "psql failed")
    return json.loads(completed.stdout)


def check_connection():
    return select_rows("""
        SELECT current_database() AS database, current_user AS username,
               inet_server_port() AS port,
               current_setting('transaction_read_only')::boolean AS read_only
    """)[0]


def list_tables():
    return select_rows("""
        SELECT table_schema AS schema, table_name AS name, table_type AS type
        FROM information_schema.tables
        WHERE left(table_schema, 3) <> 'pg_' AND table_schema <> 'information_schema'
        ORDER BY table_schema, table_name
    """)


def validate_table(schema, table):
    if not all(isinstance(name, str) and name and "\0" not in name for name in (schema, table)):
        raise ValueError("Provide a nonempty schema and table name.")
    if schema.startswith("pg_") or schema == "information_schema":
        raise ValueError("Use list_tables to find tables in application schemas.")


def describe_table(table, schema="public"):
    validate_table(schema, table)
    schema_literal = "'" + schema.replace("'", "''") + "'"
    table_literal = "'" + table.replace("'", "''") + "'"
    return select_rows(f"""
        SELECT a.attname AS name, format_type(a.atttypid, a.atttypmod) AS type,
               NOT a.attnotnull AS nullable
        FROM pg_attribute AS a
        JOIN pg_class AS c ON c.oid = a.attrelid
        JOIN pg_namespace AS n ON n.oid = c.relnamespace
        WHERE n.nspname::text = {schema_literal} AND c.relname::text = {table_literal}
          AND a.attnum > 0 AND NOT a.attisdropped AND c.relkind IN ('r', 'p', 'v', 'm', 'f')
        ORDER BY a.attnum
    """)


def sample_rows(table, schema="public", limit=10):
    validate_table(schema, table)
    if type(limit) is not int or not 1 <= limit <= 100:
        raise ValueError("The row limit must be an integer from 1 to 100.")
    relation = ".".join('"' + name.replace('"', '""') + '"' for name in (schema, table))
    return select_rows(f"SELECT * FROM {relation} LIMIT {limit}")


def admissions_counts():
    rows = select_rows("""
        SELECT dimension, name, count
        FROM lms_dashboard.admissions_counts
        ORDER BY dimension, count DESC, name
    """)
    counts = {"byCourse": [], "byLocation": []}
    for row in rows:
        counts[row["dimension"]].append({"name": row["name"], "count": row["count"]})
    return counts


TABLE_PROPERTIES = {"table": {"type": "string"}, "schema": {"type": "string", "default": "public"}}
TOOLS = {
    "check_connection": (check_connection, "Check the database connection.", {}, []),
    "list_tables": (list_tables, "List application tables and views.", {}, []),
    "describe_table": (describe_table, "List a table's columns and types.", TABLE_PROPERTIES, ["table"]),
    "sample_rows": (
        sample_rows,
        "Read up to 100 rows from an application table or view.",
        {**TABLE_PROPERTIES, "limit": {"type": "integer", "minimum": 1, "maximum": 100, "default": 10}},
        ["table"],
    ),
}
if os.environ.get("POSTGRES_MCP_MODE") == "admissions":
    TOOLS = {
        "admissions_counts": (admissions_counts, "Read admissions totals by course and location.", {}, []),
    }

PROTOCOL_VERSIONS = {"2024-11-05", "2025-03-26", "2025-06-18", "2025-11-25"}


def handle_request(request):
    method = request.get("method")
    params = request.get("params", {})
    if method == "initialize":
        version = params.get("protocolVersion")
        return {
            "protocolVersion": version if version in PROTOCOL_VERSIONS else "2025-11-25",
            "capabilities": {"tools": {}},
            "serverInfo": {"name": "postgres", "version": "1.0.0"},
        }
    if method == "ping":
        return {}
    if method == "tools/list":
        return {"tools": [
            {
                "name": name,
                "description": description,
                "inputSchema": {
                    "type": "object", "properties": properties, "required": required,
                    "additionalProperties": False,
                },
                "annotations": {"readOnlyHint": True},
            }
            for name, (_, description, properties, required) in TOOLS.items()
        ]}
    if method == "tools/call":
        tool = TOOLS.get(params.get("name"))
        if tool is None:
            raise ValueError("Unknown tool name.")
        try:
            result = tool[0](**params.get("arguments", {}))
        except (OSError, ValueError, TypeError, RuntimeError, subprocess.TimeoutExpired) as error:
            message = "Admissions counts are unavailable." if tool[0] is admissions_counts else str(error)
            return {"isError": True, "content": [{"type": "text", "text": message}]}
        return {"content": [{"type": "text", "text": json.dumps(result, ensure_ascii=False)}]}
    raise LookupError("Method not found.")


def main():
    for line in sys.stdin.buffer:
        response = {"jsonrpc": "2.0", "id": None}
        try:
            request = json.loads(line)
            if not isinstance(request, dict) or request.get("jsonrpc") != "2.0" or "method" not in request:
                response["error"] = {"code": -32600, "message": "Invalid request."}
            elif "id" not in request:
                continue
            else:
                response["id"] = request["id"]
                response["result"] = handle_request(request)
        except json.JSONDecodeError:
            response["error"] = {"code": -32700, "message": "Parse error."}
        except LookupError as error:
            response["error"] = {"code": -32601, "message": str(error)}
        except (AttributeError, TypeError, ValueError):
            response["error"] = {"code": -32602, "message": "Invalid params."}
        print(json.dumps(response), flush=True)


if __name__ == "__main__":
    main()
