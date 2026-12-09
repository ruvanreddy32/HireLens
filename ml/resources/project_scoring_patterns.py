import re

# Architectural & engineering complexity patterns
COMPLEXITY_CATEGORIES: dict[str, re.Pattern] = {
    # Distributed systems, concurrency, caching & architecture
    "systems_architecture": re.compile(
        r"\b("
        r"distributed|microservices?|event[\s\-_]?driven|pub[\s\-_]?sub|"
        r"message\s+queue|kafka|rabbitmq|celery|sqs|"
        r"asyncio|concurrency|multithread\w*|multiprocess\w*|parallel\w*|"
        r"sharding|partition\w*|replicat\w*|caching|redis|memcached|"
        r"rate[\s\-_]?limit\w*|load\s+balanc\w*|fault[\s\-_]?toleran\w*|"
        r"grpc|websocket|reverse\s+proxy"
        r")\b",
        re.IGNORECASE,
    ),
    # Advanced data engineering, ML, AI & algorithmic depth
    "data_and_ml_depth": re.compile(
        r"\b("
        r"rag|retrieval[\s\-_]?augmented|vector\s+search|dense\s+vector|"
        r"rerank\w*|cross[\s\-_]?encoder|embeddings?|chunking|mmr|bm25|"
        r"dimensionality\s+reduction|pca|mutual\s+information|"
        r"imbalanced\s+data|feature\s+(?:audit|engineering|selection)|"
        r"hyperparameter|catboost|xgboost|lightgbm|random\s+forest|"
        r"shap|explainab\w*|fine[\s\-_]?tun\w*|lora|transformer|llm|"
        r"indexing|query\s+planner|deduplication"
        r")\b",
        re.IGNORECASE,
    ),
    # Infrastructure, cloud, security & production engineering
    "infra_and_production": re.compile(
        r"\b("
        r"docker|container\w*|kubernetes|k8s|helm|"
        r"ci[\s\-_]?cd|github\s+actions|jenkins|terraform|"
        r"monitoring|prometheus|grafana|observability|telemetry|"
        r"aws|gcp|azure|serverless|lambda|cloud\s+run|"
        r"ingestion\s+pipeline|etl|end[\s\-_]?to[\s\-_]?end\s+pipeline"
        r")\b",
        re.IGNORECASE,
    ),
}

# Generic tutorial / toy app discount patterns
TOY_APP_PATTERN = re.compile(
    r"\b("
    r"to[\s\-_]?do\s+(?:list|app)|"
    r"calculator|"
    r"tic[\s\-_]?tac[\s\-_]?toe|"
    r"weather\s+app(?:\s+using\s+fetch)?|"
    r"simple\s+crud|"
    r"basic\s+blog|"
    r"clone\s+of"
    r")\b",
    re.IGNORECASE,
)

# Quantified impact & metrics extraction patterns
METRIC_PATTERNS = [
    # Explicit benchmark metrics: MRR, AUC, Accuracy, Latency, QPS
    re.compile(
        r"\b(mrr|auc|pr[\s\-_]?auc|recall(?:@\d+)?|precision|f1[\s\-_]?score|accuracy|latency|qps|rps|throughput|p95|p99)\s*(?:of|@\d+|[:=~])?\s*~?\d+(?:\.\d+)?",
        re.IGNORECASE,
    ),
    # Percentage improvements: "~51% of fraud", "reduced by 45%"
    re.compile(
        r"(?:~|\b)\d+(?:\.\d+)?%\s*(?:of\s+[\w\-]+|[\w\-]+)?",
        re.IGNORECASE,
    ),
    # Scale & volume numbers: "~450 features", "10M+ users", "5,000 QPS"
    re.compile(
        r"(?:~|\b)\d+(?:\.\d+)?\s*(?:k|m|million|billion|gb|tb|pb|features?|records?|users?|queries|qps|rps|ms|transactions?|benchmark)\b",
        re.IGNORECASE,
    ),
    # Optimization outcome verbs: "reduced latency", "boosted throughput"
    re.compile(
        r"\b(reduced|improved|increased|boosted|cut|optimized|saved|achieved)\s+[^.,;\n]{0,30}\b(?:by|to|of)?\s*~?\d+(?:\.\d+)?(?:\s*%)?",
        re.IGNORECASE,
    ),
]

# Role presets for project weightings
PROJECT_ROLE_PRESETS: dict[str, dict[str, float]] = {
    "balanced": {
        "stack_alignment": 0.40,
        "complexity": 0.35,
        "impact_metrics": 0.25,
    },
    "stack_heavy": {
        "stack_alignment": 0.60,
        "complexity": 0.25,
        "impact_metrics": 0.15,
    },
    "complexity_focus": {
        "complexity": 0.50,
        "stack_alignment": 0.25,
        "impact_metrics": 0.25,
    },
    "metrics_driven": {
        "impact_metrics": 0.40,
        "complexity": 0.30,
        "stack_alignment": 0.30,
    },
}
