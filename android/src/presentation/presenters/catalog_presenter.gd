class_name CatalogPresenter
extends RefCounted
## Presentador del catálogo en línea del modo docente (RF-06, RF-07 y RF-08): qué hay para esta
## tablet, la descarga con su avance, la pausa y cómo terminó.

var _fetch: FetchCatalog
var _download: DownloadPackage
var _set_code: SetTeacherCode
var _items := {}


func _init(fetch: FetchCatalog, download: DownloadPackage, set_code: SetTeacherCode = null) -> void:
	_fetch = fetch
	_download = download
	_set_code = set_code


## ¿Se puede escribir el código de docente desde el catálogo?
func can_change_code() -> bool:
	return _set_code != null


func teacher_code() -> String:
	return _set_code.current() if _set_code else ""


## Guarda el código de docente del panel web (o lo quita si se deja vacío).
func change_code(text: String) -> FormFeedbackViewModel:
	var feedback := FormFeedbackViewModel.new()
	if _set_code == null:
		feedback.errors["general"] = "Esta tablet no permite cambiar el código."
		return feedback
	var saved := _set_code.execute(text)
	if not saved.is_ok():
		feedback.errors["teacher_code"] = ClassroomMessages.TEXTS.get(saved.error, saved.message)
		return feedback
	feedback.ok = true
	feedback.id = saved.value
	feedback.notice = "Código guardado: ahora verás los retos de %s." % saved.value if not str(saved.value).is_empty() \
		else "Código quitado: el catálogo muestra solo los módulos oficiales."
	return feedback


## Consulta el catálogo. Es una corrutina: se llama con `await`.
func load() -> CatalogViewModel:
	var view := CatalogViewModel.new()
	view.title = "Catálogo de EduKids"
	var fetched: Result = await _fetch.execute()
	if not fetched.is_ok():
		view.error = fetched.message
		view.can_retry = fetched.error != &"catalog_not_configured"
		return view
	var response: CatalogResponse = fetched.value
	view.teacher_code = response.teacher_code
	if response.teacher_code.is_empty():
		view.subtitle = "Módulos oficiales de %d.° grado. Sin código de docente, los retos no se muestran." % response.grade
	else:
		view.subtitle = "Módulos oficiales de %d.° grado y retos del código %s." % [response.grade, response.teacher_code]
	_items.clear()
	for item in response.items:
		_items[item.id] = item
		view.items.append(_card(item))
	if view.items.is_empty():
		view.empty_message = "Por ahora el catálogo no tiene paquetes para esta tablet."
	return view


func _card(item: CatalogItemResponse) -> CatalogItemViewModel:
	var card := CatalogItemViewModel.new()
	card.id = item.id
	card.title = item.title
	card.icon = AreaPalette.icon_of(item.area)
	card.color = AreaPalette.color_of(item.area)
	var kind := "Módulo %d" % item.number if item.kind == &"module" else "Reto del docente"
	card.detail = "%s · %s · versión %s · %s" % [AreaPalette.name_of(item.area), kind, item.version, size_label(item.size_bytes)]
	card.progress = float(item.partial_bytes) / item.size_bytes if item.size_bytes > 0 else 0.0
	var resume := "Reanudar · %d %%" % int(card.progress * 100.0)
	match item.status:
		CatalogItemResponse.UPDATE:
			card.badge = "Versión nueva (tienes la %s)" % item.installed_version
			card.badge_kind = &"alert"
			card.action_label = resume if item.partial_bytes > 0 else "Actualizar"
		CatalogItemResponse.INSTALLED:
			card.badge = "Instalado"
			card.badge_kind = &"muted"
			card.action_label = "Instalado"
			card.action_enabled = false
		CatalogItemResponse.APP_TOO_OLD:
			card.badge = "Necesita EduKids %s" % item.min_app_version
			card.badge_kind = &"alert"
			card.action_label = "No disponible"
			card.action_enabled = false
		_:
			card.badge = "Nuevo"
			card.action_label = resume if item.partial_bytes > 0 else "Descargar"
	return card


## Descarga e instala. `on_progress(fracción, texto)` recibe el avance. Es una corrutina.
func download(item_id: String, on_progress: Callable) -> InstallFeedbackViewModel:
	var feedback := InstallFeedbackViewModel.new()
	var item: CatalogItemResponse = _items.get(item_id)
	if item == null:
		feedback.title = "No se encontró el paquete"
		feedback.message = "Vuelve a abrir el catálogo."
		return feedback
	var report := func(done: int, total: int) -> void:
		if on_progress.is_valid() and total > 0:
			on_progress.call(float(done) / total, "%d %% · %s de %s" % [int(100.0 * done / total), size_label(done), size_label(total)])
	var result: Result = await _download.execute(item, report)
	if result.is_ok():
		var response: InstallResponse = result.value
		feedback.ok = true
		feedback.title = "Paquete actualizado" if response.outcome == InstallResponse.UPDATED else "Paquete instalado"
		feedback.message = "«%s» está listo. Habilítalo para las secciones que lo vayan a usar." % response.title
		if response.outcome == InstallResponse.UPDATED:
			feedback.message = "«%s» pasó a la versión %s. Los intentos guardados se conservan." % [response.title, response.version]
		return feedback
	feedback.resumable = result.error == &"download_interrupted" or result.error == &"download_cancelled"
	feedback.title = {
		&"download_interrupted": "Se cortó la conexión",
		&"download_cancelled": "Descarga en pausa",
		&"no_space": "Falta espacio",
		&"archive_damaged": "El paquete llegó dañado",
		&"network_unavailable": "Sin conexión",
	}.get(result.error, "No se pudo instalar")
	feedback.message = result.message
	return feedback


## Pausa la descarga en curso (lo descargado queda guardado).
func pause() -> void:
	_download.pause()


## «850 KB» o «1,4 MB».
static func size_label(bytes: int) -> String:
	if bytes < 1024 * 1024:
		return "%d KB" % maxi(1, ceili(bytes / 1024.0))
	return "%s MB" % PackageRules.megabytes(bytes)
