#!/usr/bin/env python3
"""Apply the documented local Kafka and SQLite path overrides to a build copy."""
from pathlib import Path
import re
import sys

source = Path(sys.argv[1]) / "policyServer.c"
text = source.read_text(encoding="utf-8")

old_define = '#define KAFKA_BROKER "192.168.31.35:9092"'
new_define = '''#define KAFKA_BROKER_DEFAULT "192.168.31.35:9092"
static const char *netpro_kafka_brokers(void) {
    const char *configured = getenv("NETPRO_KAFKA_BROKERS");
    return configured && configured[0] ? configured : KAFKA_BROKER_DEFAULT;
}'''
if text.count(old_define) != 1:
    raise SystemExit("Expected one reference Kafka broker define; source layout changed.")
text = text.replace(old_define, new_define)

old_use = 'rd_kafka_conf_set(conf, "bootstrap.servers", KAFKA_BROKER, NULL, 0)'
new_use = 'rd_kafka_conf_set(conf, "bootstrap.servers", netpro_kafka_brokers(), NULL, 0)'
if text.count(old_use) != 1:
    raise SystemExit("Expected one Kafka broker use; source layout changed.")
text = text.replace(old_use, new_use)

pattern = r'(start_time\s*=\s*generate_string_time\(LOCAL\);\s*)init_database\(\);'
replacement = (
    r'\1const char *configured_db_path = getenv("NETPRO_POLICY_DB");\n'
    r'    if (configured_db_path && configured_db_path[0]) db_path = configured_db_path;\n'
    r'    init_database();'
)
text, count = re.subn(pattern, replacement, text, count=1)
if count != 1:
    raise SystemExit("Expected one main database initialization; source layout changed.")

source.write_text(text, encoding="utf-8")
print("Applied NETPRO_KAFKA_BROKERS and NETPRO_POLICY_DB overrides to build copy.")
