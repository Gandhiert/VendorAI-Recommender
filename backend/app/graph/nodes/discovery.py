"""Node 5: Google Places discovery untuk flow AI Discovery eksternal."""

from typing import Any

from langchain_core.runnables import RunnableConfig

from app.graph.deps import get_dependencies
from app.graph.nodes.common import error_entry, trace_entry
from app.graph.state import ProcurementState


async def discover_external_vendors(
    state: ProcurementState, config: RunnableConfig
) -> dict[str, Any]:
    """Panggil provider discovery eksternal satu kali di awal flow discovery.

    Dipanggil langsung setelah ``validate_request`` (``valid_vendors`` kosong,
    ``needed = target``). Provider belum dikonfigurasi bukan error fatal: node
    menandai ``fallback_executed=True`` dengan daftar kosong agar alur berlanjut
    ke keputusan ``no_recommendation``.
    """
    deps = get_dependencies(config)
    request = state.get("request") or {}
    target = int(request.get("top_k", 3))
    valid_count = len(state.get("valid_vendors") or [])
    needed = max(0, target - valid_count)
    metadata: dict[str, Any] = {
        "executed": True,
        "needed": needed,
        "valid_count_before": valid_count,
        "provider": "google_places",
        "returned_count": 0,
        "status": "ok",
    }
    errors = list(state.get("errors") or [])

    if deps.discover_external is None:
        metadata["status"] = "not_configured"
        metadata["reason"] = "DISCOVERY_PROVIDER_NOT_CONFIGURED"
        errors.append(
            error_entry(
                "discover_external_vendors",
                "provider_not_configured",
                "Provider Google Places discovery belum dikonfigurasi",
            )
        )
        return {
            "external_candidates": [],
            "fallback_executed": True,
            "retrieval_metadata": {
                **dict(state.get("retrieval_metadata") or {}),
                "discovery": metadata,
            },
            "errors": errors,
            "execution_trace": trace_entry(
                state, "discover_external_vendors", "skipped", reason=metadata["reason"]
            ),
        }

    try:
        raw_external = await deps.discover_external(
            request=request, needed=needed, valid_count=valid_count
        )
        external = [dict(item) for item in (raw_external or []) if isinstance(item, dict)]
        for candidate in external:
            candidate.setdefault("source", "google_places")

        # Hindari menampilkan vendor yang sudah tersimpan di MongoDB `vendors`
        # (cek place_id maupun nama_toko ternormalisasi). Bila semua kandidat
        # sekitar titik ini sudah ada di DB, biarkan kosong agar menghasilkan
        # status `no_recommendation` (tidak mengulang data existing).
        collection = getattr(deps.vendor_repository, "_collection", None)
        if external and collection is not None:
            try:
                existing_docs = await collection.find(
                    {},
                    {"_id": 0, "place_id": 1, "nama_toko": 1},
                ).to_list(length=5000)
                existing_pids = {
                    str(doc.get("place_id")).strip()
                    for doc in existing_docs
                    if doc.get("place_id")
                }
                existing_names = {
                    " ".join(str(doc.get("nama_toko") or "").lower().split())
                    for doc in existing_docs
                    if doc.get("nama_toko")
                }
                filtered = [
                    c for c in external
                    if str(c.get("place_id") or "").strip() not in existing_pids
                    and " ".join(str(c.get("nama_toko") or "").lower().split()) not in existing_names
                ]
                metadata["skipped_existing_count"] = len(external) - len(filtered)
                external = filtered
            except Exception:  # noqa: BLE001 - deduplikasi bersifat best-effort
                pass

        metadata["returned_count"] = len(external)
    except Exception as exc:  # noqa: BLE001 - node non-kritis, lanjut tanpa eksternal
        external = []
        metadata["status"] = "failed"
        metadata["reason"] = f"{type(exc).__name__}: {exc}"
        errors.append(
            error_entry(
                "discover_external_vendors",
                "discovery_failed",
                f"Google Places discovery gagal: {type(exc).__name__}: {exc}",
            )
        )

    return {
        "external_candidates": external,
        "fallback_executed": True,
        "retrieval_metadata": {
            **dict(state.get("retrieval_metadata") or {}),
            "discovery": metadata,
        },
        "errors": errors,
        "execution_trace": trace_entry(
            state,
            "discover_external_vendors",
            metadata["status"],
            returned=metadata["returned_count"],
        ),
    }
