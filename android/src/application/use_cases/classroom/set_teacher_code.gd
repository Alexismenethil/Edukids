class_name SetTeacherCode
extends RefCounted
## Caso de uso: el docente escribe o cambia su código de docente del panel web después de la
## configuración inicial (ADR-012 y RN-15). Con él, el catálogo le muestra sus retos.

var _institutions: InstitutionRepository


func _init(institutions: InstitutionRepository) -> void:
	_institutions = institutions


## El código actual, o "" si no tiene.
func current() -> String:
	var institution := _institutions.load_institution()
	return institution.teacher_code if institution and institution.teacher_code else ""


## Devuelve un Result con el código guardado (en mayúsculas), o "" si se dejó vacío.
func execute(text: String) -> Result:
	var parsed := TeacherCode.parse(text)
	if not parsed.is_ok():
		return parsed
	var saved := _institutions.save_teacher_code(parsed.value)
	if not saved.is_ok():
		return saved
	return Result.ok(parsed.value)
