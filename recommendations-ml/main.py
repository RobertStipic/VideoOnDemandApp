import asyncio
import nats

SERVICE_NAME = "python-ml-recommender"

async def main():
    nc = await nats.connect("nats://nats-srv:4222")
    print(f"[{SERVICE_NAME}] Connected to NATS")
    while True:
        await asyncio.sleep(10)

if __name__ == "__main__":
    asyncio.run(main())