"""Module registry: module key -> module class.

WHAT THIS FILE IS FOR
    The single list of modules this worker can run, with three operations:
      get(key, version)        find a module (wrong key or version -> UnknownModuleError)
      validate_config(m, raw)  check a config against the module's Pydantic model
                               -> InvalidConfigError
      describe()               ModuleInfo for every module, incl. its JSON Schema (GET /v1/modules)

WHERE IT SITS IN THE WORKFLOW
    GET /v1/modules -> describe() -> backend ImplementationSyncService upserts
    implementations (Step 2).
    POST /v1/runs (Step 3) -> get() + validate_config() before a child process is spawned.

ON THE FRONTEND
    The list of runnable implementations per paper, and the schema-driven config form (Milestone 4).
"""

from collections.abc import Iterable, Mapping
from functools import lru_cache
from typing import Any

from pydantic import BaseModel, ValidationError

from mlsl_worker.core.contracts import ModuleInfo
from mlsl_worker.core.errors import InvalidConfigError, UnknownModuleError
from mlsl_worker.diagnostics.dummy_experiment import DummyExperiment
from mlsl_worker.execution.module import ExperimentModule

type ModuleClass = type[ExperimentModule[Any]]

# Explicit list, no auto-discovery magic. Milestone 3 adds PagedAttention here.
BUILTIN_MODULES: tuple[ModuleClass, ...] = (DummyExperiment,)


class ModuleRegistry:
    # Takes the module list as an argument so tests can register extra modules.
    def __init__(self, modules: Iterable[ModuleClass] = BUILTIN_MODULES) -> None:
        self._modules: dict[str, ModuleClass] = {}
        for module in modules:
            if module.key in self._modules:
                raise ValueError(f"Duplicate module key '{module.key}'")
            self._modules[module.key] = module

    # Checking the version too: running different code than the backend recorded would break
    # reproducibility, so a stale version is rejected rather than silently upgraded.
    def get(self, module_key: str, version: str | None = None) -> ModuleClass:
        module = self._modules.get(module_key)
        if module is None or (version is not None and version != module.version):
            raise UnknownModuleError(module_key, version)
        return module

    def validate_config(self, module: ModuleClass, raw: Mapping[str, Any]) -> BaseModel:
        try:
            # The annotation keeps mypy --strict happy (ExperimentModule[Any] would give Any).
            config: BaseModel = module.config_model.model_validate(raw)
        except ValidationError as e:
            # loc is a path like ("nested", "x") -> "nested.x"; same {field, message} shape as
            # ApiError.
            errors = [
                {"field": ".".join(str(part) for part in err["loc"]), "message": err["msg"]}
                for err in e.errors()
            ]
            raise InvalidConfigError(module.key, errors) from e
        return config

    def describe(self) -> list[ModuleInfo]:
        # Sorted by key so the response order is stable.
        return [
            ModuleInfo(
                module_key=m.key,
                version=m.version,
                paper_slug=m.paper_slug,
                name=m.name,
                description=m.description,
                supported_devices=list(m.supported_devices),
                config_schema=m.config_model.model_json_schema(),
            )
            for m in sorted(self._modules.values(), key=lambda m: m.key)
        ]


# One shared instance for the app (same pattern as get_settings()).
@lru_cache(maxsize=1)
def get_registry() -> ModuleRegistry:
    return ModuleRegistry()
