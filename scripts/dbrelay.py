"""Minimal TCP relay (dev profile only): forwards 0.0.0.0:<listen> inside the container to <host>:<port>.

Used because Docker does not publish ports of containers attached only to an internal network.
Compose binds it to 127.0.0.1 on the host.
"""
import asyncio
import sys


async def pipe(reader: asyncio.StreamReader, writer: asyncio.StreamWriter) -> None:
    try:
        while data := await reader.read(65536):
            writer.write(data)
            await writer.drain()
    finally:
        writer.close()


async def handle(cr: asyncio.StreamReader, cw: asyncio.StreamWriter) -> None:
    try:
        sr, sw = await asyncio.open_connection(sys.argv[2], int(sys.argv[3]))
    except OSError:
        cw.close()
        return
    await asyncio.gather(pipe(cr, sw), pipe(sr, cw), return_exceptions=True)


async def main() -> None:
    server = await asyncio.start_server(handle, "0.0.0.0", int(sys.argv[1]))
    async with server:
        await server.serve_forever()


asyncio.run(main())
