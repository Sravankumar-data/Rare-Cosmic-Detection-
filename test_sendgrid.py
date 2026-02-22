
import asyncio
import httpx

import os
API_KEY = os.getenv("SENDGRID_API_KEY")
TO_EMAIL = "arun9912568011@gmail.com"

async def test_send():
    print(f"Testing SendGrid Key: {API_KEY[:10]}...")
    
    url = "https://api.sendgrid.com/v3/mail/send"
    headers = {
        "Authorization": f"Bearer {API_KEY}",
        "Content-Type": "application/json"
    }
    
    data = {
        "personalizations": [{"to": [{"email": TO_EMAIL}]}],
        "from": {"email": "balichaksumann@gmail.com", "name": "Cosmic Oracle"},
        "subject": "API Key Verification",
        "content": [{"type": "text/plain", "value": "If you see this, the key works."}]
    }
    
    async with httpx.AsyncClient() as client:
        resp = await client.post(url, headers=headers, json=data)
        print(f"Status: {resp.status_code}")
        print(f"Response: {resp.text}")

if __name__ == "__main__":
    asyncio.run(test_send())
