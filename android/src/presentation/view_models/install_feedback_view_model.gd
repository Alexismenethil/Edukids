class_name InstallFeedbackViewModel
extends RefCounted
## Lo que se le dice al docente después de importar un paquete.

var ok := false
var title := ""
var message := ""
## Se puede reanudar (la descarga se cortó o quedó en pausa).
var resumable := false
