import re
from typing import Optional
from urllib.parse import urlsplit

from ml.resources.proof_of_work_patterns import (
    CODE_REPO_DOMAINS as _CODE_REPO_DOMAINS,
    LIVE_DEMO_DOMAINS as _LIVE_DEMO_DOMAINS,
    COMPETITIVE_DOMAINS as _COMPETITIVE_DOMAINS,
    HACKATHON_KEYWORDS_PATTERN as _HACKATHON_KEYWORDS_PATTERN,
    ROLE_PRESETS,
)
from ml.scoring.common import resolve_weights


def harvest_proof_signals(candidate_data: dict) -> dict:
    """Extract verifiable external proof signals from parsed candidate data."""
    signals = {
        "profile_repos": [],
        "project_repos": [],
        "live_demos": [],
        "competitive_profiles": {},
        "hackathon_mentions": [],
    }

    if not isinstance(candidate_data, dict):
        return signals

    # 1. Contact metadata links
    meta_links = candidate_data.get("metadata", {}).get("links", {})
    if isinstance(meta_links, dict):
        for url in meta_links.values():
            if not isinstance(url, str):
                continue
            url_clean = url.strip()
            u_lower = url_clean.lower()

            if any(dom in u_lower for dom in _CODE_REPO_DOMAINS):
                signals["profile_repos"].append(url_clean)

            try:
                profile = urlsplit(url_clean if "://" in url_clean else f"https://{url_clean}")
                host = (profile.hostname or "").removeprefix("www.")
            except ValueError:
                continue
            platform = _COMPETITIVE_DOMAINS.get(host)
            if platform and profile.scheme in ("http", "https") and profile.username is None:
                signals["competitive_profiles"][platform] = url_clean

    # 2. Project links
    projects = candidate_data.get("projects", [])
    if isinstance(projects, list):
        for proj in projects:
            if not isinstance(proj, dict):
                continue

            proj_links = proj.get("links", [])
            all_links = []
            if isinstance(proj_links, list):
                for lk in proj_links:
                    if isinstance(lk, dict) and "url" in lk:
                        all_links.append((lk.get("label", ""), lk.get("url", "")))
                    elif isinstance(lk, str) and lk.strip():
                        all_links.append(("", lk.strip()))

            for field in ("link", "github_link", "url", "repo"):
                val = proj.get(field)
                if isinstance(val, str) and val.strip():
                    all_links.append(("", val.strip()))

            for label, url in all_links:
                if not isinstance(url, str) or not url.strip():
                    continue
                url_clean = url.strip()
                u_lower = url_clean.lower()
                l_lower = (label or "").lower()

                if any(dom in u_lower for dom in _CODE_REPO_DOMAINS):
                    if url_clean not in signals["project_repos"]:
                        signals["project_repos"].append(url_clean)
                elif (
                    any(dom in u_lower for dom in _LIVE_DEMO_DOMAINS)
                    or "demo" in l_lower
                    or "live" in l_lower
                    or "app" in l_lower
                ):
                    if url_clean not in signals["live_demos"]:
                        signals["live_demos"].append(url_clean)

    # 3. Achievements and hackathon mentions
    achievements_text = candidate_data.get("achievements_raw", "")
    if isinstance(achievements_text, str) and achievements_text.strip():
        for line in achievements_text.split("\n"):
            line_clean = line.strip(" -•*\t")
            if line_clean and _HACKATHON_KEYWORDS_PATTERN.search(line_clean):
                signals["hackathon_mentions"].append(line_clean)

    for proj in (projects if isinstance(projects, list) else []):
        if isinstance(proj, dict):
            desc = proj.get("description", "")
            if isinstance(desc, str) and _HACKATHON_KEYWORDS_PATTERN.search(desc):
                match = _HACKATHON_KEYWORDS_PATTERN.search(desc)
                if match:
                    snippet = f"Project {proj.get('name', '')}: {match.group(0)}"
                    if snippet not in signals["hackathon_mentions"]:
                        signals["hackathon_mentions"].append(snippet)

    return signals


_GITHUB_PATH = re.compile(r"^/([a-zA-Z0-9_-]+)(?:/([a-zA-Z0-9_.-]+))?(?:/|$)")


def _extract_github_entity(url: str) -> tuple[Optional[str], Optional[str]]:
    if not isinstance(url, str):
        return None, None
    value = url.strip()
    try:
        parsed = urlsplit(value if "://" in value else f"https://{value}")
        if parsed.scheme not in ("http", "https") or parsed.hostname not in ("github.com", "www.github.com"):
            return None, None
    except ValueError:
        return None, None
    match = _GITHUB_PATH.match(parsed.path.lower())
    if not match:
        return None, None
    owner, repo = match.groups()
    return owner, repo.removesuffix(".git") if repo else None


def _project_links(project: dict) -> list[str]:
    links = [project.get(field) for field in ("link", "github_link", "url", "repo")]
    links.extend(link.get("url") if isinstance(link, dict) else link for link in project.get("links") or [])
    return [link for link in links if isinstance(link, str) and link.strip()]


def _score_projects_with_averaging(
    projects: list[dict],
    profile_repos: list[str],
    project_repos: list[str],
    telemetry: Optional[dict],
) -> tuple[float, dict]:
    """Verify only public repository identities present in authenticated telemetry."""
    telemetry = telemetry if isinstance(telemetry, dict) and telemetry.get("verified") else {}
    username = (telemetry.get("github_username") or telemetry.get("username") or "").strip().lower()
    originals = {(username, name.lower()) for name in telemetry.get("publicRepoNames", [])}
    forks = {(username, name.lower()) for name in telemetry.get("forkedRepoNames", [])}
    for repo in telemetry.get("repos", []):
        if not isinstance(repo, dict) or repo.get("private") or not isinstance(repo.get("name"), str):
            continue
        identity = (username, repo["name"].lower())
        if isinstance(repo.get("full_name"), str):
            identity = _extract_github_entity(f'https://github.com/{repo["full_name"]}')
        if repo.get("fork") is True:
            forks.add(identity)
        elif repo.get("fork") is False:
            originals.add(identity)
    originals.difference_update(forks)
    originals = {identity for identity in originals if all(identity)}
    forks = {identity for identity in forks if all(identity)}

    candidates = [
        (proj.get("title") or proj.get("name") or "Unnamed Project", _project_links(proj))
        for proj in projects if isinstance(proj, dict)
    ]
    if not candidates:
        candidates = [(url, [url]) for url in project_repos]

    scores: list[float] = []
    verified: list[str] = []
    unverified: list[str] = []
    forked: list[str] = []
    for name, links in candidates:
        identities = {_extract_github_entity(url) for url in links}
        if identities & originals:
            verified.append(name)
            scores.append(100.0)
        elif identities & forks:
            unverified.append(name)
            forked.append(name)
            scores.append(40.0)
        else:
            unverified.append(name)
            scores.append(40.0 if telemetry or any(repo for _, repo in identities) else 0.0)

    average = round(sum(scores) / len(scores), 1) if scores else 0.0
    if scores:
        score = average
    elif originals:
        score = 60.0
    else:
        score = 40.0 if profile_repos else 0.0
    return score, {
        "is_authenticated": bool(telemetry),
        "verified_projects": verified,
        "unverified_projects": unverified,
        "forked_projects": forked,
        "project_count": len(scores),
        "average_score": average,
    }


def _score_live_deployments(live_demos: list[str]) -> float:
    """Score verified live demos and deployed apps."""
    num_demos = len(live_demos)
    if num_demos >= 2:
        return 100.0
    elif num_demos == 1:
        return 70.0
    return 0.0


def _score_problem_solving(competitive_profiles: dict[str, str]) -> float:
    """Score competitive coding and problem-solving profiles."""
    num_profiles = len(competitive_profiles)
    if num_profiles >= 2:
        return 100.0
    if num_profiles == 1:
        return 80.0
    return 0.0


def _score_hackathons(hackathon_mentions: list[str]) -> float:
    """Score hackathons, competitions, and recognized achievements."""
    num_mentions = len(hackathon_mentions)
    if num_mentions >= 2:
        return 100.0
    elif num_mentions == 1:
        return 75.0
    return 0.0


def score_proof_of_work(
    candidate_data: dict,
    preset: str = "balanced",
    custom_weights: Optional[dict[str, float]] = None,
) -> dict:
    """Compute unified proof-of-work score across repos, demos, and competitions."""
    norm_weights, preset_name = resolve_weights(
        presets=ROLE_PRESETS,
        keys=("code_repos", "live_deployments", "problem_solving", "hackathons"),
        default_weights={k: 0.25 for k in ("code_repos", "live_deployments", "problem_solving", "hackathons")},
        preset=preset,
        custom_weights=custom_weights,
    )

    signals = harvest_proof_signals(candidate_data)

    github_telemetry = (
        candidate_data.get("github_telemetry")
        if isinstance(candidate_data, dict)
        else None
    )

    projects = (
        candidate_data.get("projects", [])
        if isinstance(candidate_data, dict)
        else []
    )

    code_repos_score, github_audit = _score_projects_with_averaging(
        projects=projects,
        profile_repos=signals["profile_repos"],
        project_repos=signals["project_repos"],
        telemetry=github_telemetry,
    )

    sub_scores = {
        "code_repos": code_repos_score,
        "live_deployments": _score_live_deployments(
            live_demos=signals["live_demos"],
        ),
        "problem_solving": _score_problem_solving(
            competitive_profiles=signals["competitive_profiles"],
        ),
        "hackathons": _score_hackathons(
            hackathon_mentions=signals["hackathon_mentions"],
        ),
    }

    proof_of_work_score = sum(
        norm_weights[k] * sub_scores[k] for k in norm_weights
    )

    return {
        "proof_of_work_score": round(proof_of_work_score, 1),
        "sub_scores": {k: round(v, 1) for k, v in sub_scores.items()},
        "active_weights": {k: round(v, 2) for k, v in norm_weights.items()},
        "preset_used": preset_name,
        "evidence": {
            "profile_repos": signals["profile_repos"],
            "project_repos": signals["project_repos"],
            "live_demos": signals["live_demos"],
            "competitive_profiles": signals["competitive_profiles"],
            "hackathons_detected": signals["hackathon_mentions"],
            "github_verification": github_audit,
        },
    }
