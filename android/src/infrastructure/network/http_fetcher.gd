class_name HttpFetcher
extends RefCounted
## GET por HTTP o HTTPS con HTTPClient, sin nodos: avanza un poco en cada cuadro del juego (la
## pantalla no se congela), entrega el cuerpo por partes, se puede cancelar y sigue redirecciones.
## Si no llega nada durante TIMEOUT_MS, se da por cortada la conexión.

const TIMEOUT_MS := 15000
const MAX_REDIRECTS := 4
const NO_NETWORK := "No hay conexión con el catálogo. Revisa que la tablet esté conectada a internet (en la Dirección)."

## Ponerlo en true detiene la petición en curso.
var cancelled := false


## Pide `url`. `on_start(status, headers)` se llama al llegar los encabezados (claves en
## minúsculas) y `on_body(chunk)` con cada parte del cuerpo de una respuesta 2xx. Devuelve Result
## con {"status", "headers", "received", "length", "complete"}. Es una corrutina.
func fetch(url: String, headers: PackedStringArray, on_body: Callable, on_start: Callable = Callable()) -> Result:
	var target := url
	for hop in MAX_REDIRECTS + 1:
		var parsed := parse_url(target)
		if not parsed.is_ok():
			return parsed
		var answer: Result = await _request(parsed.value, headers, on_body, on_start)
		if not answer.is_ok():
			return answer
		var reply: Dictionary = answer.value
		if int(reply["status"]) in [301, 302, 303, 307, 308] and reply["headers"].has("location"):
			target = resolve(target, str(reply["headers"]["location"]))
			continue
		return answer
	return Result.fail(&"download_failed", "El servidor redirigió demasiadas veces.")


## Separa una dirección en {"tls", "host", "port", "path"}.
static func parse_url(url: String) -> Result:
	var tls := url.begins_with("https://")
	if not tls and not url.begins_with("http://"):
		return Result.fail(&"catalog_url_invalid", "La dirección «%s» no empieza con http:// ni https://." % url)
	var rest := url.substr(8 if tls else 7)
	var slash := rest.find("/")
	var authority := rest if slash < 0 else rest.substr(0, slash)
	var path := "/" if slash < 0 else rest.substr(slash)
	var host := authority
	var port := 443 if tls else 80
	var colon := authority.rfind(":")
	if colon > 0 and authority.substr(colon + 1).is_valid_int():
		host = authority.substr(0, colon)
		port = int(authority.substr(colon + 1))
	if host.is_empty():
		return Result.fail(&"catalog_url_invalid", "La dirección «%s» no tiene servidor." % url)
	return Result.ok({"tls": tls, "host": host, "port": port, "path": path})


## Resuelve una dirección relativa («/v1/…» o «paquete.zip») respecto de otra.
static func resolve(base: String, reference: String) -> String:
	if reference.begins_with("http://") or reference.begins_with("https://"):
		return reference
	var parsed := parse_url(base)
	if not parsed.is_ok():
		return reference
	var parts: Dictionary = parsed.value
	var origin := "%s://%s" % ["https" if parts["tls"] else "http", parts["host"]]
	if parts["port"] != (443 if parts["tls"] else 80):
		origin += ":%d" % parts["port"]
	if reference.begins_with("/"):
		return origin + reference
	var folder := str(parts["path"]).get_slice("?", 0).get_base_dir()
	return origin + folder.path_join(reference)


func _request(target: Dictionary, headers: PackedStringArray, on_body: Callable, on_start: Callable) -> Result:
	var client := HTTPClient.new()
	client.read_chunk_size = 64 * 1024
	var tls: TLSOptions = TLSOptions.client() if target["tls"] else null
	if client.connect_to_host(target["host"], target["port"], tls) != OK:
		return Result.fail(&"network_unavailable", NO_NETWORK)
	var last := Time.get_ticks_msec()
	while client.get_status() in [HTTPClient.STATUS_RESOLVING, HTTPClient.STATUS_CONNECTING]:
		client.poll()
		if cancelled:
			client.close()
			return Result.fail(&"download_cancelled", "Descarga en pausa.")
		if Time.get_ticks_msec() - last > TIMEOUT_MS:
			client.close()
			return Result.fail(&"network_unavailable", NO_NETWORK)
		await _frame()
	if client.get_status() != HTTPClient.STATUS_CONNECTED:
		client.close()
		return Result.fail(&"network_unavailable", NO_NETWORK)
	var all_headers := PackedStringArray(["User-Agent: EduKids", "Accept: */*"])
	all_headers.append_array(headers)
	if client.request(HTTPClient.METHOD_GET, target["path"], all_headers) != OK:
		client.close()
		return Result.fail(&"network_unavailable", NO_NETWORK)
	last = Time.get_ticks_msec()
	while client.get_status() == HTTPClient.STATUS_REQUESTING:
		client.poll()
		if Time.get_ticks_msec() - last > TIMEOUT_MS:
			client.close()
			return Result.fail(&"network_unavailable", NO_NETWORK)
		await _frame()
	if not client.has_response():
		# Sin respuesta (el servidor rechazó o cortó la conexión): para quien usa la tablet es lo mismo
		# que no tener conexión. Algunos sistemas dicen «conectado» antes de saber que no hay nadie.
		client.close()
		return Result.fail(&"network_unavailable", NO_NETWORK)
	var status := client.get_response_code()
	var reply_headers := {}
	var raw_headers := client.get_response_headers_as_dictionary()
	for key: String in raw_headers:
		reply_headers[key.to_lower()] = raw_headers[key]
	var accepted := status >= 200 and status < 300
	if on_start.is_valid():
		on_start.call(status, reply_headers)
	var length := client.get_response_body_length()
	var received := 0
	last = Time.get_ticks_msec()
	while client.get_status() == HTTPClient.STATUS_BODY:
		if cancelled:
			client.close()
			return Result.fail(&"download_cancelled", "Descarga en pausa.")
		client.poll()
		if client.get_status() != HTTPClient.STATUS_BODY:
			break
		var chunk := client.read_response_body_chunk()
		if chunk.is_empty():
			if Time.get_ticks_msec() - last > TIMEOUT_MS:
				break
			await _frame()
			continue
		last = Time.get_ticks_msec()
		received += chunk.size()
		if accepted and on_body.is_valid():
			on_body.call(chunk)
	var broken := client.get_status() == HTTPClient.STATUS_CONNECTION_ERROR
	var complete := received >= length if length >= 0 else not broken
	client.close()
	return Result.ok({"status": status, "headers": reply_headers, "received": received, "length": length, "complete": complete})


static func _frame() -> void:
	await (Engine.get_main_loop() as SceneTree).process_frame
