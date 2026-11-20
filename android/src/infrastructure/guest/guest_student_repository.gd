class_name GuestStudentRepository
extends StudentRepository
## Un perfil local, sin PIN y fuera de la lista y los reportes del aula.

const GUEST_ID := "local-guest"

var _store: GuestFileStore


func _init(store: GuestFileStore) -> void:
	_store = store


func list_students(_section_id: String, _include_inactive: bool) -> Array[Student]:
	return []


func find_student(student_id: String) -> Student:
	if student_id != GUEST_ID:
		return null
	var student := Student.new(GUEST_ID, "", "Invitado", PinCredential.new("", ""))
	student.avatar = Avatar.from_dict(_store.snapshot()["avatar"])
	return student


func save_student(student: Student) -> Result:
	if student == null or student.id != GUEST_ID:
		return Result.fail(&"guest_not_found", "No existe ese perfil de invitado.")
	var data := _store.snapshot()
	data["avatar"] = student.avatar.to_dict() if student.has_avatar() else {}
	return _store.save(data)
