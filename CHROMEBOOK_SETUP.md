# Running on Chrome OS

Chrome OS cannot run the Windows `.bat` files. Use the Linux terminal instead.

## First-time setup

1. Turn on Linux on the Chromebook:
   - Settings
   - Developers
   - Linux development environment
   - Turn on

2. Install Node.js LTS in the Linux terminal. One common method is:

   ```bash
   sudo apt update
   sudo apt install -y nodejs npm
   ```

   If the installed Node version is too old for Next.js, install the current LTS from <https://nodejs.org>.

3. Open the project folder in the Linux terminal.

4. Run:

   ```bash
   chmod +x setup.sh start.sh
   ./start.sh
   ```

The app opens at:

```text
http://localhost:3016
```

Keep the terminal window open while using the app. Closing it stops the server.

## Later runs

Use:

```bash
./start.sh
```

The setup script is safe to re-run. It only installs or repairs dependencies when needed.
