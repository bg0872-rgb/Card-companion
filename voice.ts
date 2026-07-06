/**
 * Direct phone-to-phone connection. No computer, no internet — just a raw TCP socket
 * between the two phones over Wi-Fi (same network) or a personal hotspot.
 *
 * Install:  npx expo install react-native-tcp-socket
 *
 * Design: the HOST phone opens a TCP server on a fixed port and shows its IP address
 * on screen (Wi-Fi gives every phone an IP already; no pairing service needed). The
 * COMPANION phone types that IP in once (or scans a QR code showing it — see the
 * optional enhancement below) and connects directly. After that, it's a persistent
 * two-way socket: host pushes state/events, companion pushes voice/manual actions.
 *
 * >>> THIS FILE NEEDS REAL-DEVICE TESTING. <<<
 * Sockets, permissions, and background/foreground behavior can't be verified in a
 * sandboxed environment — only on actual iOS/Android hardware. The message CONTENTS
 * flowing over this connection are already fully tested (tools/test_protocol.ts); what
 * remains is confirming the transport itself connects reliably on your phones/network.
 *
 * Optional upgrade once this works: add automatic discovery with
 * `react-native-zeroconf` (Bonjour/mDNS) so the companion finds the host without typing
 * an IP at all — the code below is written so that swap only touches `start()`.
 */
import TcpSocket from "react-native-tcp-socket";

const PORT = 51820; // arbitrary; pick any free high port

type Role = "host" | "companion";

export class Connection {
  private role: Role;
  private server: any = null;
  private socket: any = null;
  private messageHandler: ((raw: string) => void) | null = null;
  private connectedHandler: (() => void) | null = null;
  private buffer = "";

  constructor(role: Role) {
    this.role = role;
  }

  onMessage(fn: (raw: string) => void) { this.messageHandler = fn; }
  onPeerConnected(fn: () => void) { this.connectedHandler = fn; }

  /** Host: start listening. Companion: call connectTo(hostIp) instead, after start(). */
  async start(): Promise<void> {
    if (this.role === "host") {
      this.server = TcpSocket.createServer((socket: any) => {
        this.socket = socket;
        this.wireSocket(socket);
        this.connectedHandler?.();
      }).listen({ port: PORT, host: "0.0.0.0" });
      // Show `myLocalIp()` on screen so the companion phone can type it in.
    }
    // Companion role: nothing to do yet until the person enters the host's IP —
    // call connectTo() from the UI once they have it.
  }

  connectTo(hostIp: string) {
    this.socket = TcpSocket.createConnection({ port: PORT, host: hostIp }, () => {
      this.connectedHandler?.();
    });
    this.wireSocket(this.socket);
  }

  private wireSocket(socket: any) {
    socket.on("data", (data: string | { toString(): string }) => {
      // Messages are newline-delimited JSON so multiple/partial TCP chunks reassemble
      // correctly instead of corrupting a JSON.parse mid-message.
      this.buffer += data.toString();
      let idx: number;
      while ((idx = this.buffer.indexOf("\n")) >= 0) {
        const line = this.buffer.slice(0, idx);
        this.buffer = this.buffer.slice(idx + 1);
        if (line) this.messageHandler?.(line);
      }
    });
    socket.on("error", (e: any) => console.warn("Connection error:", e));
    socket.on("close", () => console.warn("Peer disconnected"));
  }

  send(raw: string) {
    this.socket?.write(raw + "\n");
  }

  stop() {
    this.socket?.destroy();
    this.server?.close();
  }
}

/**
 * Best-effort local IP lookup so the host can display it for the companion to type in.
 * react-native-tcp-socket doesn't expose this directly; use `expo-network`:
 *   npx expo install expo-network
 *   import * as Network from "expo-network";
 *   const ip = await Network.getIpAddressAsync();
 * Wire that into the HostScreen status text in app/App.tsx once installed.
 */
export async function myLocalIp(): Promise<string> {
  throw new Error("Wire this to expo-network's getIpAddressAsync() — see comment above.");
}
