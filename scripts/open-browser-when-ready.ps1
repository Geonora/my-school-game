# Polls the dev server's port and opens the default browser as soon as it
# starts accepting TCP connections. Times out after the given number of
# seconds (default 300 = 5 minutes) so we don't run forever if something
# goes wrong with the dev server.
param(
    [int]$Port = 3016,
    [string]$Url = "http://localhost:3016",
    [int]$TimeoutSeconds = 300
)

for ($i = 0; $i -lt $TimeoutSeconds; $i++) {
    try {
        $client = New-Object System.Net.Sockets.TcpClient
        $client.Connect("localhost", $Port)
        $client.Close()
        Start-Process $Url
        exit 0
    } catch {
        Start-Sleep -Seconds 1
    }
}

exit 1
