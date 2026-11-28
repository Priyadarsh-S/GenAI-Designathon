from dataclasses import dataclass


@dataclass(frozen=True, slots=True)
class LanguageSpec:
    name: str
    file_extension: str
    docker_image: str
    comment_prefix: str


SUPPORTED_LANGUAGES: dict[str, LanguageSpec] = {
    "python": LanguageSpec(
        name="python",
        file_extension=".py",
        docker_image="python:3.12-alpine",
        comment_prefix="#",
    ),
    "javascript": LanguageSpec(
        name="javascript",
        file_extension=".js",
        docker_image="node:20-alpine",
        comment_prefix="//",
    ),
    "java": LanguageSpec(
        name="java",
        file_extension=".java",
        docker_image="eclipse-temurin:21-alpine",
        comment_prefix="//",
    ),
    "cpp": LanguageSpec(
        name="cpp",
        file_extension=".cpp",
        docker_image="gcc:14-alpine",
        comment_prefix="//",
    ),
    "go": LanguageSpec(
        name="go",
        file_extension=".go",
        docker_image="golang:1.23-alpine",
        comment_prefix="//",
    ),
}


def get_language_spec(language: str) -> LanguageSpec:
    key = language.lower().strip()
    if key not in SUPPORTED_LANGUAGES:
        raise ValueError(f"Unsupported language: {language}")
    return SUPPORTED_LANGUAGES[key]
