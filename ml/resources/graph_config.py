"""Skills knowledge graph edge definitions and adjacency weights."""

# Tier weights
TIER_SUBSTITUTE = 0.85
TIER_DEPENDENCY = 0.90
TIER_COMPANION  = 0.65
TIER_CROSS_DOM  = 0.25

SKILL_EDGES = [

    #  1. WEB DEVELOPMENT — BACKEND

    # --- Language ↔ Framework Dependencies ---
    ("FastAPI",        "Python",       TIER_DEPENDENCY),
    ("Flask",          "Python",       TIER_DEPENDENCY),
    ("Django",         "Python",       TIER_DEPENDENCY),
    ("Express.js",     "Node.js",      TIER_DEPENDENCY),
    ("NestJS",         "Node.js",      TIER_DEPENDENCY),
    ("Spring Boot",    "Java",         TIER_DEPENDENCY),
    ("Ruby on Rails",  "Ruby",         TIER_DEPENDENCY),
    ("ASP.NET",        "C#",           TIER_DEPENDENCY),
    ("Gin",            "Go",           TIER_DEPENDENCY),
    ("Actix Web",      "Rust",         TIER_DEPENDENCY),
    ("Laravel",        "PHP",          TIER_DEPENDENCY),
    ("Node.js",        "JavaScript",   TIER_DEPENDENCY),

    # --- Backend Framework Substitutes ---
    ("FastAPI",        "Flask",        TIER_SUBSTITUTE),
    ("FastAPI",        "Django",       TIER_SUBSTITUTE),
    ("Flask",          "Django",       TIER_SUBSTITUTE),
    ("Express.js",     "NestJS",       TIER_SUBSTITUTE),
    ("Express.js",     "FastAPI",      TIER_SUBSTITUTE),
    ("Spring Boot",    "ASP.NET",      TIER_SUBSTITUTE),
    ("Gin",            "Actix Web",    TIER_SUBSTITUTE),

    #  2. WEB DEVELOPMENT — FRONTEND

    # --- Language ↔ Framework Dependencies ---
    ("React",          "JavaScript",   TIER_DEPENDENCY),
    ("Angular",        "TypeScript",   TIER_DEPENDENCY),
    ("Vue.js",         "JavaScript",   TIER_DEPENDENCY),
    ("Svelte",         "JavaScript",   TIER_DEPENDENCY),

    # --- Frontend Framework Substitutes ---
    ("React",          "Angular",      TIER_SUBSTITUTE),
    ("React",          "Vue.js",       TIER_SUBSTITUTE),
    ("Angular",        "Vue.js",       TIER_SUBSTITUTE),
    ("Vue.js",         "Svelte",       TIER_SUBSTITUTE),
    ("React",          "Svelte",       TIER_SUBSTITUTE),

    # --- Meta-Framework Companions ---
    ("React",          "Next.js",      TIER_COMPANION),
    ("Vue.js",         "Nuxt.js",      TIER_COMPANION),
    ("Svelte",         "SvelteKit",    TIER_COMPANION),
    ("Next.js",        "Nuxt.js",      TIER_SUBSTITUTE),

    # --- Frontend Ecosystem Companions ---
    ("React",          "Redux",        TIER_COMPANION),
    ("React",          "React Router", TIER_COMPANION),
    ("Vue.js",         "Vuex",         TIER_COMPANION),
    ("Vue.js",         "Pinia",        TIER_COMPANION),
    ("Angular",        "RxJS",         TIER_COMPANION),
    ("TypeScript",     "JavaScript",   TIER_DEPENDENCY),

    # --- CSS / Styling Substitutes ---
    ("Tailwind CSS",   "Bootstrap",    TIER_SUBSTITUTE),
    ("Tailwind CSS",   "CSS",          TIER_COMPANION),
    ("Bootstrap",      "CSS",          TIER_COMPANION),

    #  3. DATA SCIENCE / ML / DL

    # --- Language Dependencies ---
    ("Pandas",         "Python",       TIER_DEPENDENCY),
    ("NumPy",          "Python",       TIER_DEPENDENCY),
    ("Scikit-learn",   "Python",       TIER_DEPENDENCY),
    ("SciPy",          "Python",       TIER_DEPENDENCY),
    ("Matplotlib",     "Python",       TIER_DEPENDENCY),

    # --- ML Framework Substitutes ---
    ("PyTorch",        "TensorFlow",   TIER_SUBSTITUTE),
    ("TensorFlow",     "Keras",        TIER_COMPANION),
    ("PyTorch",        "Python",       TIER_DEPENDENCY),
    ("TensorFlow",     "Python",       TIER_DEPENDENCY),
    ("Keras",          "Python",       TIER_DEPENDENCY),
    ("JAX",            "Python",       TIER_DEPENDENCY),
    ("JAX",            "PyTorch",      TIER_SUBSTITUTE),

    # --- DS Ecosystem Companions ---
    ("Pandas",         "NumPy",        TIER_COMPANION),
    ("Pandas",         "Scikit-learn", TIER_COMPANION),
    ("Matplotlib",     "Seaborn",      TIER_COMPANION),
    ("Seaborn",        "Python",       TIER_DEPENDENCY),
    ("Scikit-learn",   "XGBoost",      TIER_COMPANION),
    ("Scikit-learn",   "LightGBM",     TIER_COMPANION),
    ("XGBoost",        "LightGBM",     TIER_SUBSTITUTE),
    ("XGBoost",        "Python",       TIER_DEPENDENCY),
    ("LightGBM",       "Python",       TIER_DEPENDENCY),
    ("Jupyter",        "Python",       TIER_COMPANION),

    # --- Deep Learning Companions ---
    ("PyTorch",        "Hugging Face", TIER_COMPANION),
    ("TensorFlow",     "TensorFlow Serving", TIER_COMPANION),
    ("PyTorch",        "ONNX",         TIER_COMPANION),

    #  4. GenAI / RAG / LLM STACK

    ("LangChain",      "Python",       TIER_DEPENDENCY),
    ("LlamaIndex",     "Python",       TIER_DEPENDENCY),
    ("LangChain",      "LlamaIndex",   TIER_SUBSTITUTE),
    ("LangChain",      "OpenAI API",   TIER_COMPANION),
    ("OpenAI API",     "Python",       TIER_DEPENDENCY),
    ("Hugging Face",   "PyTorch",      TIER_COMPANION),
    ("Hugging Face",   "Python",       TIER_DEPENDENCY),
    ("Pinecone",       "FAISS",        TIER_SUBSTITUTE),
    ("ChromaDB",       "FAISS",        TIER_SUBSTITUTE),
    ("Pinecone",       "ChromaDB",     TIER_SUBSTITUTE),
    ("LangChain",      "Pinecone",     TIER_COMPANION),
    ("LangChain",      "ChromaDB",     TIER_COMPANION),
    ("LlamaIndex",     "Pinecone",     TIER_COMPANION),

    #  5. DATABASES & CACHING

    # --- RDBMS Substitutes ---
    ("PostgreSQL",     "MySQL",        TIER_SUBSTITUTE),
    ("PostgreSQL",     "SQL Server",   TIER_SUBSTITUTE),
    ("MySQL",          "MariaDB",      TIER_SUBSTITUTE),
    ("MySQL",          "SQL Server",   TIER_SUBSTITUTE),

    # --- NoSQL Substitutes ---
    ("MongoDB",        "DynamoDB",     TIER_SUBSTITUTE),
    ("MongoDB",        "Cassandra",    TIER_SUBSTITUTE),
    ("Cassandra",      "DynamoDB",     TIER_SUBSTITUTE),

    # --- SQL ↔ ORM Companions ---
    ("PostgreSQL",     "SQLAlchemy",   TIER_COMPANION),
    ("MySQL",          "SQLAlchemy",   TIER_COMPANION),
    ("SQLAlchemy",     "Python",       TIER_DEPENDENCY),
    ("Django",         "PostgreSQL",   TIER_COMPANION),

    # --- Caching Substitutes ---
    ("Redis",          "Memcached",    TIER_SUBSTITUTE),

    # --- Search Engine Substitutes ---
    ("Elasticsearch",  "Solr",         TIER_SUBSTITUTE),
    ("Elasticsearch",  "OpenSearch",   TIER_SUBSTITUTE),

    # --- Graph Database ---
    ("Neo4j",          "PostgreSQL",   TIER_SUBSTITUTE),

    #  6. DevOps / CONTAINERS / ORCHESTRATION

    ("Docker",         "Kubernetes",   TIER_COMPANION),
    ("Docker",         "Podman",       TIER_SUBSTITUTE),
    ("Kubernetes",     "Helm",         TIER_COMPANION),
    ("Kubernetes",     "Docker Swarm", TIER_SUBSTITUTE),

    # --- CI/CD Substitutes ---
    ("Jenkins",        "GitHub Actions", TIER_SUBSTITUTE),
    ("GitHub Actions", "GitLab CI",     TIER_SUBSTITUTE),
    ("Jenkins",        "GitLab CI",     TIER_SUBSTITUTE),
    ("CircleCI",       "GitHub Actions", TIER_SUBSTITUTE),

    # --- IaC Substitutes ---
    ("Terraform",      "Pulumi",       TIER_SUBSTITUTE),
    ("Terraform",      "CloudFormation", TIER_SUBSTITUTE),
    ("Ansible",        "Chef",         TIER_SUBSTITUTE),
    ("Ansible",        "Puppet",       TIER_SUBSTITUTE),

    # --- Monitoring Substitutes ---
    ("Prometheus",     "Datadog",      TIER_SUBSTITUTE),
    ("Grafana",        "Prometheus",   TIER_COMPANION),
    ("Grafana",        "Datadog",      TIER_SUBSTITUTE),

    #  7. CLOUD PLATFORMS

    ("AWS",            "GCP",          TIER_SUBSTITUTE),
    ("AWS",            "Azure",        TIER_SUBSTITUTE),
    ("GCP",            "Azure",        TIER_SUBSTITUTE),

    # --- Cloud Service Companions ---
    ("AWS",            "S3",           TIER_COMPANION),
    ("AWS",            "Lambda",       TIER_COMPANION),
    ("AWS",            "EC2",          TIER_COMPANION),
    ("AWS",            "DynamoDB",     TIER_COMPANION),
    ("GCP",            "BigQuery",     TIER_COMPANION),
    ("GCP",            "Cloud Run",    TIER_COMPANION),
    ("Azure",          "Azure Functions", TIER_COMPANION),

    # --- Serverless Substitutes ---
    ("Lambda",         "Cloud Run",    TIER_SUBSTITUTE),
    ("Lambda",         "Azure Functions", TIER_SUBSTITUTE),

    #  8. MESSAGING & STREAMING

    ("Kafka",          "RabbitMQ",     TIER_SUBSTITUTE),
    ("Kafka",          "AWS SQS",      TIER_SUBSTITUTE),
    ("RabbitMQ",       "AWS SQS",      TIER_SUBSTITUTE),
    ("Kafka",          "Apache Flink", TIER_COMPANION),
    ("Kafka",          "Spark Streaming", TIER_COMPANION),

    #  9. BIG DATA & ANALYTICS

    ("Apache Spark",   "Python",       TIER_DEPENDENCY),
    ("Apache Spark",   "Hadoop",       TIER_COMPANION),
    ("Apache Spark",   "Databricks",   TIER_COMPANION),
    ("Apache Airflow", "Python",       TIER_DEPENDENCY),
    ("Apache Airflow", "Apache Spark", TIER_COMPANION),
    ("dbt",            "SQL",          TIER_DEPENDENCY),
    ("dbt",            "Snowflake",    TIER_COMPANION),
    ("Snowflake",      "BigQuery",     TIER_SUBSTITUTE),
    ("Snowflake",      "Redshift",     TIER_SUBSTITUTE),
    ("BigQuery",       "Redshift",     TIER_SUBSTITUTE),

    # 10. CROSS-DOMAIN EDGES

    ("React",          "FastAPI",      TIER_CROSS_DOM),
    ("React",          "Django",       TIER_CROSS_DOM),
    ("React",          "Node.js",      TIER_CROSS_DOM),
    ("Angular",        "Spring Boot",  TIER_CROSS_DOM),
    ("Vue.js",         "Laravel",      TIER_CROSS_DOM),
    ("Docker",         "PostgreSQL",   TIER_CROSS_DOM),
    ("Docker",         "MongoDB",      TIER_CROSS_DOM),
    ("Docker",         "Redis",        TIER_CROSS_DOM),
    ("Kubernetes",     "PostgreSQL",   TIER_CROSS_DOM),
    ("Terraform",      "AWS",          TIER_CROSS_DOM),
    ("Terraform",      "GCP",          TIER_CROSS_DOM),
    ("Terraform",      "Docker",       TIER_CROSS_DOM),
    ("GitHub Actions", "Docker",       TIER_CROSS_DOM),
    ("FastAPI",        "PostgreSQL",   TIER_CROSS_DOM),
    ("FastAPI",        "Redis",        TIER_CROSS_DOM),
    ("FastAPI",        "Docker",       TIER_CROSS_DOM),
    ("Django",         "Redis",        TIER_CROSS_DOM),
    ("Scikit-learn",   "FastAPI",      TIER_CROSS_DOM),
    ("PyTorch",        "Docker",       TIER_CROSS_DOM),
    ("LangChain",      "FastAPI",      TIER_CROSS_DOM),
    ("LangChain",      "React",        TIER_CROSS_DOM),
    ("Kafka",          "Docker",       TIER_CROSS_DOM),
    ("Elasticsearch",  "Django",       TIER_CROSS_DOM),
    ("Prometheus",     "Kubernetes",   TIER_CROSS_DOM),
    ("Apache Airflow", "Docker",       TIER_CROSS_DOM),
    ("Apache Spark",   "Kafka",        TIER_CROSS_DOM),
]
