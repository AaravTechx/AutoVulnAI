import net from 'net';

export async function scanPorts(target: string): Promise<number[]> {
  console.log(`Scanning ports for ${target}...`);
  
  let host = target;
  if (host.startsWith('http://') || host.startsWith('https://')) {
    try {
      host = new URL(host).hostname;
    } catch (e) {
      // Ignore
    }
  }

  // Common ports to check to avoid taking too long
  const portsToCheck = [21, 22, 23, 25, 53, 80, 110, 143, 443, 445, 3306, 3389, 5432, 8080, 8443];
  const openPorts: number[] = [];

  const checkPort = (port: number): Promise<void> => {
    return new Promise((resolve) => {
      const socket = new net.Socket();
      socket.setTimeout(1500); // 1.5 second timeout

      socket.on('connect', () => {
        openPorts.push(port);
        socket.destroy();
        resolve();
      });

      socket.on('timeout', () => {
        socket.destroy();
        resolve();
      });

      socket.on('error', () => {
        socket.destroy();
        resolve();
      });

      socket.connect(port, host);
    });
  };

  // Run in parallel chunks to avoid too many open sockets
  const chunkSize = 5;
  for (let i = 0; i < portsToCheck.length; i += chunkSize) {
    const chunk = portsToCheck.slice(i, i + chunkSize);
    await Promise.all(chunk.map(checkPort));
  }

  return openPorts.sort((a, b) => a - b);
}
