class_name CatalogItemResponse
extends RefCounted
## Un paquete del catálogo con su estado en esta tablet.

## Puede descargarse ya: es nuevo, o es una versión más nueva de uno instalado.
const NEW := &"new"
const UPDATE := &"update"
const INSTALLED := &"installed"
## Pide una versión de EduKids más nueva que la de esta tablet.
const APP_TOO_OLD := &"app_too_old"

var id := ""
var kind: StringName = &""
var title := ""
var area: StringName = &""
var number := 0
var stop := ""
var version := ""
var installed_version := ""
var min_app_version := ""
var size_bytes := 0
var sha256 := ""
var download_url := ""
var file_name := ""
var status: StringName = NEW
## Bytes de una descarga anterior que quedó a medias (para «Reanudar»).
var partial_bytes := 0
