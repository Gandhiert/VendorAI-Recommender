from fastapi import FastAPI
from pydantic import BaseModel
from fastapi.middleware.cors import CORSMiddleware

app = FastAPI()

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_methods=["*"],
    allow_headers=["*"],
)

class KebutuhanUser(BaseModel):
    teks_kebutuhan: str
    budget: int

@app.post("/api/recommendations")
def dapatkan_rekomendasi(request: KebutuhanUser):
    return [
        {"vendor_id": 1, "name": "Vendor Katering A", "score": 0.95, "harga": 4500000},
        {"vendor_id": 2, "name": "Vendor Katering B", "score": 0.88, "harga": 4800000},
        {"vendor_id": 3, "name": "Vendor Katering C", "score": 0.72, "harga": 5000000}
    ]

@app.post("/api/generate-explanation")
def buat_penjelasan(vendor_id: int):
    return {
        "explanation": f"Vendor dengan ID {vendor_id} direkomendasikan karena harganya masuk budget dan ratingnya bintang 5."
    }
