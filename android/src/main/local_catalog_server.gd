class_name LocalCatalogServer
extends Node
## Servidor del catálogo para la demostración y las pruebas: imita la API v1 (GET /v1/catalog y la
## descarga por rangos) en 127.0.0.1. Puede ir lento (para ver el avance), cortar una descarga a
## propósito (para probar que se reanuda) o no aceptar rangos (como un servidor viejo). No se usa
## en el aula: la versión real del catálogo es la API del Sprint 8.

## Bytes que manda por cuadro (0: todo de una vez).
var throttle := 0
## Corta la próxima descarga después de mandar esta cantidad de bytes del archivo (-1: no corta).
var cut_after := -1
## Ignora «Range» y siempre manda el archivo entero (respuesta 200).
var ignore_range := false
## Lo que le pidieron: [{"path": String, "range": String}].
var requests: Array[Dictionary] = []
var port := 0

var _server := TCPServer.new()
var _entries: Array[Dictionary] = []
var _files := {}
var _clients: Array[Dictionary] = []


## Escucha en el primer puerto libre desde 8765. Devuelve el puerto (0 si no pudo).
func start() -> int:
	for candidate in range(8765, 8900):
		if _server.listen(candidate, "127.0.0.1") == OK:
			port = candidate
			return port
	return 0


func url() -> String:
	return "http://127.0.0.1:%d" % port


## Deja de escuchar (el puerto queda cerrado).
func stop() -> void:
	_server.stop()


## Publica el ZIP de `zip_path`: arma su entrada del catálogo con el manifiesto, el tamaño y el
## SHA-256. `extra` cambia campos de la entrada (por ejemplo, para simular datos malos).
func publish(zip_path: String, extra: Dictionary = {}) -> Dictionary:
	var bytes := FileAccess.get_file_as_bytes(zip_path)
	var reader := ZIPReader.new()
	reader.open(zip_path)
	var manifest: Dictionary = JSON.parse_string(reader.read_file("manifest.json").get_string_from_utf8())
	reader.close()
	var download := "/v1/packages/%s/%s/download" % [manifest["id"], manifest["version"]]
	var context := HashingContext.new()
	context.start(HashingContext.HASH_SHA256)
	context.update(bytes)
	var entry := {
		"id": manifest["id"], "kind": manifest["kind"], "title": manifest["title"], "area": manifest["area"],
		"grade": manifest["grade"], "number": manifest.get("number", 0), "chapter": manifest.get("chapter", "sierra"),
		"stop": manifest.get("stop", ""), "version": manifest["version"],
		"min_app_version": manifest.get("min_app_version", ""), "size_bytes": bytes.size(),
		"sha256": context.finish().hex_encode(), "download_url": download,
		"teacher_code": (manifest.get("author", {}) as Dictionary).get("teacher_code", ""),
		"published_at": manifest.get("created_at", ""),
	}
	entry.merge(extra, true)
	_entries.append(entry)
	_files[download] = bytes
	return entry


func _exit_tree() -> void:
	for client in _clients:
		(client["peer"] as StreamPeerTCP).disconnect_from_host()
	_server.stop()


func _process(_delta: float) -> void:
	while _server.is_listening() and _server.is_connection_available():
		_clients.append({"peer": _server.take_connection(), "in": PackedByteArray(), "out": PackedByteArray(),
			"answered": false, "done": false})
	for client in _clients:
		_serve(client)
	_clients = _clients.filter(func(client: Dictionary) -> bool: return not client["done"])


func _serve(client: Dictionary) -> void:
	var peer: StreamPeerTCP = client["peer"]
	peer.poll()
	if peer.get_status() != StreamPeerTCP.STATUS_CONNECTED:
		client["done"] = true
		return
	if not client["answered"]:
		var available := peer.get_available_bytes()
		if available > 0:
			# Los PackedByteArray se copian al sacarlos del diccionario: hay que volver a guardarlo.
			var buffer: PackedByteArray = client["in"]
			buffer.append_array(peer.get_partial_data(available)[1])
			client["in"] = buffer
		var text := (client["in"] as PackedByteArray).get_string_from_utf8()
		if text.contains("\r\n\r\n"):
			client["out"] = _respond(text)
			client["answered"] = true
		return
	var out: PackedByteArray = client["out"]
	if out.is_empty():
		peer.disconnect_from_host()
		client["done"] = true
		return
	var amount := out.size() if throttle <= 0 else mini(throttle, out.size())
	var sent: Array = peer.put_partial_data(out.slice(0, amount))
	if sent[0] == OK:
		client["out"] = out.slice(int(sent[1]))


func _respond(request: String) -> PackedByteArray:
	var lines := request.split("\r\n")
	var target := lines[0].get_slice(" ", 1)
	var path := target.get_slice("?", 0)
	var query := target.get_slice("?", 1) if target.contains("?") else ""
	var wanted := ""
	for line in lines:
		if line.to_lower().begins_with("range:"):
			wanted = line.substr(6).strip_edges()
	requests.append({"path": path, "range": wanted})
	if path == "/v1/catalog":
		return _catalog(query)
	if _files.has(path):
		return _file(_files[path], wanted)
	return _reply(404, "Not Found", "text/plain", "No encontrado".to_utf8_buffer())


func _catalog(query: String) -> PackedByteArray:
	var params := {}
	for pair in query.split("&", false):
		params[pair.get_slice("=", 0)] = pair.get_slice("=", 1).uri_decode()
	var grade := int(params.get("grade", "0"))
	if grade <= 0:
		return _reply(400, "Bad Request", "application/json", JSON.stringify({"error": "grade"}).to_utf8_buffer())
	var code := str(params.get("teacherCode", "")).to_upper()
	var listed: Array = []
	for entry in _entries:
		if int(entry["grade"]) != grade:
			continue
		if entry["kind"] == "challenge" and (code.is_empty() or str(entry["teacher_code"]) != code):
			continue
		var visible := entry.duplicate()
		if visible["kind"] == "module":
			visible.erase("teacher_code")
		listed.append(visible)
	var body := JSON.stringify({"format_version": "1.0", "generated_at": "2026-11-14T00:00:00Z", "packages": listed})
	return _reply(200, "OK", "application/json; charset=utf-8", body.to_utf8_buffer())


func _file(bytes: PackedByteArray, wanted: String) -> PackedByteArray:
	var start := 0
	var partial := not wanted.is_empty() and not ignore_range and wanted.begins_with("bytes=")
	if partial:
		start = int(wanted.substr(6).get_slice("-", 0))
		if start >= bytes.size():
			return _reply(416, "Range Not Satisfiable", "text/plain", PackedByteArray(),
				["Content-Range: bytes */%d" % bytes.size()])
	var body := bytes.slice(start)
	var extra: Array[String] = []
	if partial:
		extra.append("Content-Range: bytes %d-%d/%d" % [start, bytes.size() - 1, bytes.size()])
	var length := body.size()
	if cut_after >= 0:
		body = body.slice(0, mini(cut_after, body.size()))
		cut_after = -1
	return _reply(206 if partial else 200, "Partial Content" if partial else "OK", "application/zip", body, extra, length)


func _reply(code: int, reason: String, type: String, body: PackedByteArray, extra: Array = [], length: int = -1) -> PackedByteArray:
	var head := "HTTP/1.1 %d %s\r\nContent-Type: %s\r\nContent-Length: %d\r\nAccept-Ranges: bytes\r\nConnection: close\r\n" % [
		code, reason, type, body.size() if length < 0 else length]
	for line: String in extra:
		head += line + "\r\n"
	var out := (head + "\r\n").to_utf8_buffer()
	out.append_array(body)
	return out
