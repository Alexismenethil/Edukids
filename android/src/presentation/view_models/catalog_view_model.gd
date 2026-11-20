class_name CatalogViewModel
extends RefCounted
## La ventana del catálogo en línea: título, para quién es y sus paquetes, o el problema.

var title := ""
var subtitle := ""
## Código de docente configurado ("" si no tiene): con él aparecen sus retos.
var teacher_code := ""
var items: Array[CatalogItemViewModel] = []
var empty_message := ""
## Si no se pudo consultar: qué pasó y si vale la pena reintentar.
var error := ""
var can_retry := false
