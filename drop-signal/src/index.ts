import { DropRoom } from "./DropRoom";
import { resolveRoomKey } from "./roomLogic";

export { DropRoom };

export interface Env {
  DROP_ROOM: DurableObjectNamespace<DropRoom>;
}

export default {
  async fetch(request: Request, env: Env): Promise<Response> {
    const url = new URL(request.url);

    if (url.pathname === "/health") {
      return Response.json({ ok: true });
    }

    if (url.pathname !== "/ws") {
      return new Response("Not found", { status: 404 });
    }

    const clientIp = request.headers.get("CF-Connecting-IP") || "unknown";
    const roomParam = url.searchParams.get("room");
    const roomKey = await resolveRoomKey(roomParam, clientIp);

    const stub = env.DROP_ROOM.get(env.DROP_ROOM.idFromName(roomKey));
    const forwardUrl = new URL(request.url);
    forwardUrl.searchParams.set("roomId", roomKey);

    return stub.fetch(new Request(forwardUrl.toString(), request));
  },
};
