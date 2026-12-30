import net from "node:net";

const answers = (port, host) =>
  new Promise((resolve) => {
    const socket = net.connect({ port, host });
    const done = (inUse) => {
      socket.destroy();
      resolve(inUse);
    };
    socket.setTimeout(500, () => done(false));
    socket.once("connect", () => done(true));
    socket.once("error", () => done(false));
  });

// Windows and macOS let a second server "start" on a port that another program
// holds on a different address (127.0.0.1, 0.0.0.0 or ::1), so ask each one.
// Linux refuses such a listen by itself. Nothing to check for a named pipe.
export const isPortInUse = async (port, platform = process.platform) => {
  const number = Number(port);
  if (platform === "linux" || !Number.isInteger(number) || number <= 0) return false;
  const found = await Promise.all(["127.0.0.1", "::1"].map((host) => answers(number, host)));
  return found.includes(true);
};
