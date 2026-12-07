"""SkillMap X Backend Package."""

import importlib.abc
import importlib.machinery
import importlib.util
import pathlib
import sys


class _SQLAlchemyPurePyFallback(importlib.abc.MetaPathFinder):
    """Falls back to SQLAlchemy's pure-Python modules if native .pyd extensions are blocked."""

    _force_pure = False

    def find_spec(self, fullname, path, target=None):
        if not (fullname.startswith("sqlalchemy.") and fullname.endswith("_cy") and path):
            return None
        mod = fullname.rsplit(".", 1)[-1]
        py_path = next(
            (pathlib.Path(d) / f"{mod}.py" for d in path if (pathlib.Path(d) / f"{mod}.py").exists()),
            None,
        )
        if not self._force_pure:
            ext_spec = importlib.machinery.PathFinder.find_spec(fullname, path, target)
            if ext_spec and isinstance(ext_spec.loader, importlib.machinery.ExtensionFileLoader):
                orig_exec = ext_spec.loader.exec_module

                def _safe_exec(module):
                    try:
                        orig_exec(module)
                    except (ImportError, OSError):
                        _SQLAlchemyPurePyFallback._force_pure = True
                        if py_path is not None:
                            py_spec = importlib.util.spec_from_file_location(fullname, str(py_path))
                            if py_spec and py_spec.loader:
                                py_spec.loader.exec_module(module)
                                return
                        raise

                ext_spec.loader.exec_module = _safe_exec
                return ext_spec
        if py_path is not None:
            return importlib.util.spec_from_file_location(fullname, str(py_path))
        return None


if sys.platform == "win32" and not any(
    isinstance(f, _SQLAlchemyPurePyFallback) for f in sys.meta_path
):
    sys.meta_path.insert(0, _SQLAlchemyPurePyFallback())
