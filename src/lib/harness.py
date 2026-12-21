# Exercise test harness. Shared verbatim by the browser (Pyodide worker) and
# scripts/check-exercises.mjs (local python3), so both grade identically.
#
# __primer_run(payload_json) -> result_json
#   payload: {"code": str, "tests": [{"name": str, "code": str}]}
#   result:  {"ok": bool, "stdout": str, "error": str|None,
#             "results": [{"name", "passed", "message"}], "passed": int, "total": int}
import io as __primer_io
import json as __primer_json
import traceback as __primer_tb
import contextlib as __primer_ctx


def __primer_format_exc(filename):
    import sys
    etype, value, tb = sys.exc_info()
    frames = [f for f in __primer_tb.extract_tb(tb) if f.filename == filename]
    where = f" (line {frames[-1].lineno})" if frames else ""
    return f"{etype.__name__}{where}: {value}"


def __primer_run(payload_json):
    payload = __primer_json.loads(payload_json)
    code, tests = payload["code"], payload["tests"]
    ns = {"__name__": "__main__"}
    out = __primer_io.StringIO()
    result = {"ok": True, "stdout": "", "error": None, "results": [], "passed": 0, "total": len(tests)}
    try:
        with __primer_ctx.redirect_stdout(out):
            exec(compile(code, "<your code>", "exec"), ns)
    except BaseException:  # noqa: BLE001 - report everything to the learner
        result["ok"] = False
        result["error"] = __primer_format_exc("<your code>")
    result["stdout"] = out.getvalue()[-20000:]
    for t in tests:
        if not result["ok"]:
            result["results"].append({"name": t["name"], "passed": False, "message": "not run: your code raised an error"})
            continue
        tns = dict(ns)
        try:
            with __primer_ctx.redirect_stdout(__primer_io.StringIO()):
                exec(compile(t["code"], "<test>", "exec"), tns)
            result["results"].append({"name": t["name"], "passed": True, "message": ""})
            result["passed"] += 1
        except AssertionError as e:
            msg = str(e) or "assertion failed"
            result["results"].append({"name": t["name"], "passed": False, "message": msg})
        except BaseException:  # noqa: BLE001
            result["results"].append({"name": t["name"], "passed": False, "message": __primer_format_exc("<test>")})
    return __primer_json.dumps(result)
