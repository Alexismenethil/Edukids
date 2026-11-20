@abstract class_name CatalogGateway
extends RefCounted
## Puerto: el catálogo público de EduKids (API v1, solo lectura y sin iniciar sesión). Se consulta
## en la Dirección, que tiene internet (RF-06, ADR-012).


## Los paquetes publicados para el grado y el código de docente (puede ir vacío). Devuelve Result
## con la lista de entradas tal como llegan (diccionarios) o el motivo si no hubo respuesta.
## Es una corrutina: se llama con `await`.
@abstract func fetch(grade: int, teacher_code: String) -> Result


## ¿Hay una dirección configurada para el catálogo?
@abstract func is_configured() -> bool
