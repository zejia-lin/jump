package com.fedrogue.game

import android.content.Context
import android.net.wifi.WifiManager
import android.os.Handler
import android.os.Looper
import android.webkit.JavascriptInterface
import android.webkit.WebView
import org.json.JSONObject
import java.io.BufferedInputStream
import java.io.BufferedOutputStream
import java.io.Closeable
import java.io.DataInputStream
import java.io.DataOutputStream
import java.net.DatagramPacket
import java.net.DatagramSocket
import java.net.Inet4Address
import java.net.InetAddress
import java.net.InetSocketAddress
import java.net.NetworkInterface
import java.net.ServerSocket
import java.net.Socket
import java.net.SocketTimeoutException
import java.util.Locale
import java.util.concurrent.LinkedBlockingQueue
import java.util.concurrent.atomic.AtomicLong

class LanBridge(
    private val context: Context,
    private val webView: WebView
) {

    private val mainHandler = Handler(Looper.getMainLooper())
    private val stateLock = Any()
    private val queueLock = Any()

    private val sendQueue = LinkedBlockingQueue<String>(SEND_QUEUE_CAPACITY)

    private val hostGen = AtomicLong(0L)
    private val peerGen = AtomicLong(0L)
    private val discoveryGen = AtomicLong(0L)
    private val connectGen = AtomicLong(0L)

    @Volatile
    private var isHosting = false

    @Volatile
    private var isDiscovering = false

    @Volatile
    private var currentRoomName: String = ""

    @Volatile
    private var currentRoomCode: String = ""

    @Volatile
    private var currentMetaJson: String = "{}"

    @Volatile
    private var serverSocket: ServerSocket? = null

    @Volatile
    private var peerSocket: Socket? = null

    @Volatile
    private var connectingSocket: Socket? = null

    @Volatile
    private var discoverySocket: DatagramSocket? = null

    private var acceptThread: Thread? = null
    private var broadcastThread: Thread? = null
    private var discoveryThread: Thread? = null
    private var connectThread: Thread? = null
    private var readerThread: Thread? = null
    private var writerThread: Thread? = null

    private var multicastLock: WifiManager.MulticastLock? = null

    @JavascriptInterface
    fun isAvailable(): Boolean = true

    @JavascriptInterface
    fun getLocalIp(): String {
        return try {
            val interfaces = NetworkInterface.getNetworkInterfaces() ?: return "0.0.0.0"
            var bestIp: String? = null
            var bestScore = -1

            while (interfaces.hasMoreElements()) {
                val ni = interfaces.nextElement() ?: continue
                val upAndValid = try {
                    ni.isUp && !ni.isLoopback
                } catch (_: Throwable) {
                    false
                }
                if (!upAndValid) continue

                val name = (ni.name ?: "").lowercase(Locale.US)
                val isPreferred = name.startsWith("wlan") ||
                    name.startsWith("ap") ||
                    name.startsWith("swlan") ||
                    name.startsWith("softap") ||
                    name.startsWith("eth")
                val isCellular = name.startsWith("rmnet") || name.startsWith("ccmni")

                val addrs = ni.inetAddresses ?: continue
                while (addrs.hasMoreElements()) {
                    val addr = addrs.nextElement() ?: continue
                    if (addr !is Inet4Address || addr.isLoopbackAddress) continue
                    val hostAddr = addr.hostAddress ?: continue
                    if (hostAddr.isEmpty() || hostAddr == "0.0.0.0") continue

                    val score = when {
                        isPreferred && addr.isSiteLocalAddress -> 100
                        isPreferred && !addr.isLinkLocalAddress -> 90
                        isPreferred -> 80
                        !isCellular && addr.isSiteLocalAddress -> 60
                        addr.isSiteLocalAddress -> 40
                        else -> -1
                    }

                    if (score > bestScore) {
                        bestScore = score
                        bestIp = hostAddr
                    }
                }
            }

            bestIp ?: "0.0.0.0"
        } catch (_: Throwable) {
            "0.0.0.0"
        }
    }

    @JavascriptInterface
    fun startHost(roomName: String, roomCode: String, metaJson: String): Boolean {
        var bindError: Throwable? = null
        synchronized(stateLock) {
            closeLocked()

            val server = try {
                ServerSocket().apply {
                    reuseAddress = true
                    bind(InetSocketAddress(TCP_PORT))
                }
            } catch (e: Throwable) {
                bindError = e
                null
            }

            if (server == null) {
                closeLocked()
            } else {
                currentRoomName = roomName
                currentRoomCode = roomCode
                currentMetaJson = metaJson
                serverSocket = server
                isHosting = true
                val myHostGen = hostGen.incrementAndGet()

                val aThread = Thread({ runAcceptLoop(server, myHostGen) }, "LanBridge-Accept-$myHostGen").apply {
                    isDaemon = true
                }
                val bThread = Thread({ runBroadcastLoop(myHostGen) }, "LanBridge-Broadcast-$myHostGen").apply {
                    isDaemon = true
                }
                acceptThread = aThread
                broadcastThread = bThread
                aThread.start()
                bThread.start()
            }
        }

        val err = bindError
        if (err != null) {
            emitEvent(
                JSONObject().apply {
                    put("type", "error")
                    put("message", "无法启动局域网房主: ${err.message ?: err.javaClass.simpleName}")
                }
            )
            return false
        }

        val localIp = getLocalIp()
        emitEvent(
            JSONObject().apply {
                put("type", "host_started")
                put("ip", localIp)
                put("port", TCP_PORT)
            }
        )
        return true
    }

    @JavascriptInterface
    fun updateHostMeta(metaJson: String) {
        currentMetaJson = metaJson
    }

    @JavascriptInterface
    fun startDiscovery(): Boolean {
        var bindError: Throwable? = null
        synchronized(stateLock) {
            stopDiscoveryLocked()
            acquireMulticastLockLocked()

            val sock = try {
                DatagramSocket(null).apply {
                    reuseAddress = true
                    broadcast = true
                    bind(InetSocketAddress(UDP_DISCOVERY_PORT))
                    soTimeout = UDP_SO_TIMEOUT_MS
                }
            } catch (e: Throwable) {
                bindError = e
                null
            }

            if (sock == null) {
                releaseMulticastLockLocked()
            } else {
                discoverySocket = sock
                isDiscovering = true
                val myDiscGen = discoveryGen.incrementAndGet()
                val dThread = Thread({ runDiscoveryLoop(sock, myDiscGen) }, "LanBridge-Discovery-$myDiscGen").apply {
                    isDaemon = true
                }
                discoveryThread = dThread
                dThread.start()
            }
        }

        val err = bindError
        if (err != null) {
            emitEvent(
                JSONObject().apply {
                    put("type", "error")
                    put("message", "无法开启局域网扫描: ${err.message ?: err.javaClass.simpleName}")
                }
            )
            return false
        }
        return true
    }

    @JavascriptInterface
    fun stopDiscovery() {
        synchronized(stateLock) {
            stopDiscoveryLocked()
        }
    }

    @JavascriptInterface
    fun connectToHost(ip: String, port: Int): Boolean {
        val targetIp = ip.trim()
        val targetPort = if (port > 0) port else TCP_PORT
        if (targetIp.isEmpty()) {
            emitEvent(
                JSONObject().apply {
                    put("type", "error")
                    put("message", "无法连接到房主: IP 地址为空")
                }
            )
            return false
        }

        synchronized(stateLock) {
            closeLocked()
            val myConnectGen = connectGen.incrementAndGet()
            val cThread = Thread(
                { runConnect(targetIp, targetPort, myConnectGen) },
                "LanBridge-Connect-$myConnectGen"
            ).apply {
                isDaemon = true
            }
            connectThread = cThread
            cThread.start()
        }
        return true
    }

    @JavascriptInterface
    fun send(payload: String): Boolean {
        val sock = peerSocket
        if (sock == null || sock.isClosed) {
            return false
        }
        if (sendQueue.offer(payload)) {
            return true
        }
        synchronized(queueLock) {
            if (sendQueue.offer(payload)) {
                return true
            }
            val isSnap = payload.contains(SNAP_MARKER)
            val iterator = sendQueue.iterator()
            var removedSnap = false
            while (iterator.hasNext()) {
                val queued = iterator.next()
                if (queued.contains(SNAP_MARKER)) {
                    iterator.remove()
                    removedSnap = true
                    break
                }
            }
            return if (removedSnap || isSnap) {
                sendQueue.offer(payload)
            } else {
                false
            }
        }
    }

    @JavascriptInterface
    fun close() {
        synchronized(stateLock) {
            closeLocked()
        }
    }

    private fun closeLocked() {
        isHosting = false
        hostGen.incrementAndGet()
        connectGen.incrementAndGet()
        peerGen.incrementAndGet()

        stopDiscoveryLocked()

        closeQuietly(connectingSocket)
        connectingSocket = null
        connectThread?.interrupt()
        connectThread = null

        closeQuietly(peerSocket)
        peerSocket = null
        readerThread?.interrupt()
        readerThread = null
        writerThread?.interrupt()
        writerThread = null

        closeQuietly(serverSocket)
        serverSocket = null
        acceptThread?.interrupt()
        acceptThread = null
        broadcastThread?.interrupt()
        broadcastThread = null

        sendQueue.clear()
    }

    private fun runAcceptLoop(server: ServerSocket, myHostGen: Long) {
        while (isHosting && hostGen.get() == myHostGen && !server.isClosed) {
            val client = try {
                server.accept()
            } catch (_: Throwable) {
                if (!isHosting || hostGen.get() != myHostGen || server.isClosed) {
                    break
                }
                continue
            }

            try {
                client.tcpNoDelay = true
                client.keepAlive = true
            } catch (_: Throwable) {
                // Best effort socket options
            }

            if (!attachPeerSocket(client, expectedHostGen = myHostGen)) {
                break
            }
        }
    }

    private fun runBroadcastLoop(myHostGen: Long) {
        var udpSocket: DatagramSocket? = null
        try {
            udpSocket = DatagramSocket().apply {
                broadcast = true
            }
            while (isHosting && hostGen.get() == myHostGen) {
                if (peerSocket == null) {
                    sendBeacon(udpSocket)
                }
                try {
                    Thread.sleep(BEACON_INTERVAL_MS)
                } catch (_: InterruptedException) {
                    if (!isHosting || hostGen.get() != myHostGen) {
                        break
                    }
                }
            }
        } catch (_: Throwable) {
            // Exit broadcast loop on fatal socket creation failure
        } finally {
            closeQuietly(udpSocket)
        }
    }

    private fun sendBeacon(udpSocket: DatagramSocket) {
        val hostIp = getLocalIp()
        val payloadObj = JSONObject().apply {
            put("hostIp", hostIp)
            put("port", TCP_PORT)
            put("roomCode", currentRoomCode)
            put("roomName", currentRoomName)
            put("metaJson", currentMetaJson)
        }
        val bytes = (MAGIC_PREFIX + payloadObj.toString()).toByteArray(Charsets.UTF_8)

        val targets = LinkedHashSet<InetAddress>()
        try {
            targets.add(InetAddress.getByName("255.255.255.255"))
        } catch (_: Throwable) {
            // Ignore
        }

        try {
            val interfaces = NetworkInterface.getNetworkInterfaces()
            if (interfaces != null) {
                while (interfaces.hasMoreElements()) {
                    val ni = interfaces.nextElement() ?: continue
                    val upAndValid = try {
                        ni.isUp && !ni.isLoopback
                    } catch (_: Throwable) {
                        false
                    }
                    if (!upAndValid) continue

                    val ifaceAddrs = ni.interfaceAddresses ?: continue
                    for (ifaceAddr in ifaceAddrs) {
                        if (ifaceAddr?.address is Inet4Address) {
                            val bcast = ifaceAddr.broadcast
                            if (bcast != null) {
                                targets.add(bcast)
                            }
                        }
                    }
                }
            }
        } catch (_: Throwable) {
            // Ignore interface enumeration failures
        }

        for (target in targets) {
            try {
                val packet = DatagramPacket(bytes, bytes.size, target, UDP_DISCOVERY_PORT)
                udpSocket.send(packet)
            } catch (_: Throwable) {
                // Continue trying other broadcast targets (important on Android Hotspot)
            }
        }
    }

    private fun runDiscoveryLoop(sock: DatagramSocket, myDiscGen: Long) {
        val buffer = ByteArray(UDP_BUFFER_SIZE)
        while (isDiscovering && discoveryGen.get() == myDiscGen && !sock.isClosed) {
            val packet = DatagramPacket(buffer, buffer.size)
            try {
                sock.receive(packet)
            } catch (_: SocketTimeoutException) {
                continue
            } catch (_: Throwable) {
                break
            }

            val raw = try {
                String(packet.data, packet.offset, packet.length, Charsets.UTF_8)
            } catch (_: Throwable) {
                continue
            }
            if (!raw.startsWith(MAGIC_PREFIX)) continue

            val jsonText = raw.substring(MAGIC_PREFIX.length)
            val parsed = try {
                JSONObject(jsonText)
            } catch (_: Throwable) {
                continue
            }

            val payloadIp = parsed.optString("hostIp", "").trim()
            val senderIp = packet.address?.hostAddress?.trim().orEmpty()
            val resolvedIp = if (payloadIp.isEmpty() || payloadIp == "0.0.0.0") {
                senderIp
            } else {
                payloadIp
            }
            if (resolvedIp.isEmpty() || resolvedIp == "0.0.0.0") continue

            val port = parsed.optInt("port", TCP_PORT).let { if (it > 0) it else TCP_PORT }
            emitEvent(
                JSONObject().apply {
                    put("type", "room_found")
                    put("hostIp", resolvedIp)
                    put("port", port)
                    put("roomCode", parsed.optString("roomCode", ""))
                    put("roomName", parsed.optString("roomName", ""))
                    put("metaJson", parsed.optString("metaJson", "{}"))
                }
            )
        }
    }

    private fun runConnect(targetIp: String, targetPort: Int, myConnectGen: Long) {
        val socket = Socket()
        synchronized(stateLock) {
            if (connectGen.get() != myConnectGen) {
                closeQuietly(socket)
                return
            }
            connectingSocket = socket
        }

        try {
            socket.connect(InetSocketAddress(targetIp, targetPort), CONNECT_TIMEOUT_MS)
            try {
                socket.tcpNoDelay = true
                socket.keepAlive = true
            } catch (_: Throwable) {
                // Best effort socket options
            }
            attachPeerSocket(socket, expectedConnectGen = myConnectGen)
        } catch (e: Throwable) {
            closeQuietly(socket)
            val shouldEmitError = synchronized(stateLock) {
                if (connectingSocket === socket) {
                    connectingSocket = null
                }
                connectGen.get() == myConnectGen
            }
            if (shouldEmitError) {
                emitEvent(
                    JSONObject().apply {
                        put("type", "error")
                        put("message", "无法连接到房主: ${e.message ?: e.javaClass.simpleName}")
                    }
                )
            }
        }
    }

    private fun attachPeerSocket(
        socket: Socket,
        expectedHostGen: Long? = null,
        expectedConnectGen: Long? = null
    ): Boolean {
        val remoteIp = socket.inetAddress?.hostAddress ?: ""
        synchronized(stateLock) {
            if (expectedHostGen != null && (!isHosting || hostGen.get() != expectedHostGen)) {
                closeQuietly(socket)
                return false
            }
            if (expectedConnectGen != null && connectGen.get() != expectedConnectGen) {
                closeQuietly(socket)
                return false
            }

            val myPeerGen = peerGen.incrementAndGet()
            closeQuietly(peerSocket)
            readerThread?.interrupt()
            writerThread?.interrupt()
            sendQueue.clear()

            peerSocket = socket
            if (connectingSocket === socket) {
                connectingSocket = null
            }

            val rThread = Thread({ runReaderLoop(socket, myPeerGen) }, "LanBridge-Reader-$myPeerGen").apply {
                isDaemon = true
            }
            val wThread = Thread({ runWriterLoop(socket, myPeerGen) }, "LanBridge-Writer-$myPeerGen").apply {
                isDaemon = true
            }
            readerThread = rThread
            writerThread = wThread
            rThread.start()
            wThread.start()
        }

        emitEvent(
            JSONObject().apply {
                put("type", "peer_connected")
                put("ip", remoteIp)
            }
        )
        return true
    }

    private fun runReaderLoop(socket: Socket, myPeerGen: Long) {
        var unexpectedExit = false
        try {
            val input = DataInputStream(BufferedInputStream(socket.getInputStream()))
            while (peerGen.get() == myPeerGen && !socket.isClosed) {
                val len = input.readInt()
                if (len <= 0 || len > MAX_FRAME_BYTES) {
                    break
                }
                val buf = ByteArray(len)
                input.readFully(buf)
                val msg = String(buf, Charsets.UTF_8)
                dispatchMessage(msg)
            }
            unexpectedExit = (peerGen.get() == myPeerGen)
        } catch (_: Throwable) {
            unexpectedExit = (peerGen.get() == myPeerGen)
        } finally {
            if (unexpectedExit) {
                var shouldEmit = false
                synchronized(stateLock) {
                    if (peerGen.get() == myPeerGen) {
                        peerGen.incrementAndGet()
                        closeQuietly(peerSocket)
                        peerSocket = null
                        writerThread?.interrupt()
                        writerThread = null
                        readerThread = null
                        sendQueue.clear()
                        shouldEmit = true
                    }
                }
                if (shouldEmit) {
                    emitEvent(
                        JSONObject().apply {
                            put("type", "peer_disconnected")
                            put("reason", "connection_lost")
                        }
                    )
                }
            } else {
                closeQuietly(socket)
            }
        }
    }

    private fun runWriterLoop(socket: Socket, myPeerGen: Long) {
        try {
            val output = DataOutputStream(BufferedOutputStream(socket.getOutputStream()))
            while (peerGen.get() == myPeerGen && !socket.isClosed) {
                val msg = try {
                    sendQueue.take()
                } catch (_: InterruptedException) {
                    break
                }
                if (peerGen.get() != myPeerGen || socket.isClosed) {
                    break
                }
                val bytes = msg.toByteArray(Charsets.UTF_8)
                output.writeInt(bytes.size)
                output.write(bytes)
                output.flush()
            }
        } catch (_: Throwable) {
            closeQuietly(socket)
        }
    }

    private fun acquireMulticastLockLocked() {
        releaseMulticastLockLocked()
        try {
            val wifiManager =
                context.applicationContext.getSystemService(Context.WIFI_SERVICE) as? WifiManager
            val lock = wifiManager?.createMulticastLock("FedRogueLanDiscovery")
            lock?.setReferenceCounted(false)
            lock?.acquire()
            multicastLock = lock
        } catch (_: Throwable) {
            multicastLock = null
        }
    }

    private fun stopDiscoveryLocked() {
        isDiscovering = false
        discoveryGen.incrementAndGet()
        closeQuietly(discoverySocket)
        discoverySocket = null
        discoveryThread?.interrupt()
        discoveryThread = null
        releaseMulticastLockLocked()
    }

    private fun releaseMulticastLockLocked() {
        val lock = multicastLock
        multicastLock = null
        if (lock != null) {
            try {
                if (lock.isHeld) {
                    lock.release()
                }
            } catch (_: Throwable) {
                // Ignore release errors
            }
        }
    }

    private fun dispatchMessage(msg: String) {
        val js = "window.__onAndroidLanMessage && window.__onAndroidLanMessage(${JSONObject.quote(msg)});"
        mainHandler.post {
            try {
                webView.evaluateJavascript(js, null)
            } catch (_: Throwable) {
                // Ignore if WebView was destroyed
            }
        }
    }

    private fun emitEvent(obj: JSONObject) {
        val js = "window.__onAndroidLanEvent && window.__onAndroidLanEvent(${JSONObject.quote(obj.toString())});"
        mainHandler.post {
            try {
                webView.evaluateJavascript(js, null)
            } catch (_: Throwable) {
                // Ignore if WebView was destroyed
            }
        }
    }

    private fun closeQuietly(closeable: Closeable?) {
        if (closeable == null) return
        try {
            closeable.close()
        } catch (_: Throwable) {
            // Ignore close errors
        }
    }

    companion object {
        const val TCP_PORT = 29455
        const val UDP_DISCOVERY_PORT = 29456
        const val MAGIC_PREFIX = "FEDROGUE_LAN_V1|"

        private const val BEACON_INTERVAL_MS = 800L
        private const val UDP_SO_TIMEOUT_MS = 1000
        private const val UDP_BUFFER_SIZE = 2048
        private const val CONNECT_TIMEOUT_MS = 4000
        private const val SEND_QUEUE_CAPACITY = 24
        private const val MAX_FRAME_BYTES = 512 * 1024
        private const val SNAP_MARKER = "\"t\":\"snap\""
    }
}
