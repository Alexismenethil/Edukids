class_name CatalogItemViewModel
extends RefCounted
## Un paquete del catálogo en la ventana de descargas.

var id := ""
var title := ""
var detail := ""
var icon := ""
var color := Color.WHITE
var badge := ""
## ok (nuevo), alert (versión nueva o requisito) o muted (instalado).
var badge_kind: StringName = &"ok"
var action_label := ""
var action_enabled := true
## Lo ya descargado (0 a 1), para «Reanudar».
var progress := 0.0
