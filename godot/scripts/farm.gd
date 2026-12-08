# مشهد المزرعة: الرسم والكاميرا واللمس
extends Node2D

signal tapped_field(plot, screen_pos)
signal mode_changed
signal message(text)
signal changed

const TW = 104.0
const TH = 52.0
const TAP_SLOP = 14.0

var game
var mode = ""  # "" أو plow, move, seed, water, fertilizer, clean, harvest
var carried = null
var textures = {}
var gesture = {}
var fingers = {}

func texture(path):
	if not textures.has(path):
		textures[path] = load("res://images/%s.webp" % path)
	return textures[path]

func set_mode(value):
	mode = value
	carried = null
	mode_changed.emit()
	queue_redraw()

# ---------- الإسقاط المائل ----------
func corner(gx, gy):
	return Vector2((gx - gy) * TW / 2.0, (gx + gy) * TH / 2.0)

func cell_at(screen_pos):
	var p = to_local(screen_pos)
	var a = p.x / (TW / 2.0)
	var b = p.y / (TH / 2.0)
	return Vector2i(floori((b + a) / 2.0), floori((b - a) / 2.0))

func diamond(gx, gy):
	return PackedVector2Array([corner(gx, gy), corner(gx + 1, gy), corner(gx + 1, gy + 1), corner(gx, gy + 1)])

func center_camera():
	var view = get_viewport_rect().size
	var size = float(game.config("LAND_SIZE"))
	var s = clampf(view.x / (size * TW * 0.9), 0.6, 2.5)
	scale = Vector2(s, s)
	position = view / 2.0 - Vector2(0, size * TH / 2.0) * s

func zoom_at(point, factor):
	var old = scale.x
	var s = clampf(old * factor, 0.5, 3.5)
	position = point - (point - position) * (s / old)
	scale = Vector2(s, s)

# ---------- الرسم ----------
func _draw():
	var size = int(game.config("LAND_SIZE"))
	draw_rect(Rect2(-3000, -3000, 6000, 6000), Color("7fbf4d"))
	for x in size:
		for y in size:
			draw_colored_polygon(diamond(x, y), Color("8fd157") if (x + y) % 2 == 0 else Color("86c94f"))

	var plots = game.state["plots"].duplicate()
	plots.sort_custom(func(a, b): return a["gx"] + a["gy"] < b["gx"] + b["gy"])
	for plot in plots:
		draw_field(plot)

func draw_field(plot):
	var gx = int(plot["gx"])
	var gy = int(plot["gy"])
	var center = (corner(gx, gy) + corner(gx + 1, gy + 1)) / 2.0
	var shape = diamond(gx, gy)
	draw_colored_polygon(shape, Color("6a3f1f") if plot["watered"] else Color("99622f"))
	var outline = shape.duplicate()
	outline.append(shape[0])
	var edge = Color("5a3515")
	if plot["status"] == "ready":
		edge = Color("ffd83d")
	if carried != null and is_same(plot, carried):
		edge = Color.WHITE
	draw_polyline(outline, edge, 3.0)
	for i in [0.25, 0.5, 0.75]:
		draw_line(corner(gx + i, gy + 0.1), corner(gx + i, gy + 0.9), Color(0, 0, 0, 0.2), 3.0)

	if plot["crop"] == "":
		return
	var grow = float(game.crop_of(plot)["growSeconds"])
	var ratio = float(plot["progress"]) / grow
	var stage = 25
	if plot["status"] == "ready" or ratio >= 0.95:
		stage = 100
	elif ratio >= 0.65:
		stage = 75
	elif ratio >= 0.35:
		stage = 50
	var tex = texture("crops/%s_%d" % [plot["crop"], stage])
	for offset in [Vector2(0, -9), Vector2(-23, 2), Vector2(23, 2), Vector2(0, 14)]:
		draw_texture_rect(tex, Rect2(center + offset - Vector2(27, 48), Vector2(54, 54)), false)
	if plot["status"] == "growing":
		draw_rect(Rect2(center + Vector2(-20, 18), Vector2(40, 5)), Color(0, 0, 0, 0.55))
		draw_rect(Rect2(center + Vector2(-20, 18), Vector2(40 * ratio, 5)), Color("9bf05a"))
	if plot["issue"] != "":
		draw_texture_rect(texture("icons/icon_%s" % plot["issue"]), Rect2(center + Vector2(-13, -52), Vector2(26, 26)), false)

# ---------- اللمس ----------
func _input(event):
	# التقريب بإصبعين
	if event is InputEventScreenTouch:
		if event.pressed:
			fingers[event.index] = event.position
		else:
			fingers.erase(event.index)
		if fingers.size() >= 2:
			gesture = {}
	elif event is InputEventScreenDrag and fingers.has(event.index):
		if fingers.size() == 2:
			var keys = fingers.keys()
			var before = fingers[keys[0]].distance_to(fingers[keys[1]])
			fingers[event.index] = event.position
			var after = fingers[keys[0]].distance_to(fingers[keys[1]])
			if before > 0:
				zoom_at((fingers[keys[0]] + fingers[keys[1]]) / 2.0, after / before)
		else:
			fingers[event.index] = event.position

func _unhandled_input(event):
	if event is InputEventMouseButton:
		if event.button_index == MOUSE_BUTTON_WHEEL_UP and event.pressed:
			zoom_at(event.position, 1.1)
		elif event.button_index == MOUSE_BUTTON_WHEEL_DOWN and event.pressed:
			zoom_at(event.position, 1.0 / 1.1)
		elif event.button_index == MOUSE_BUTTON_LEFT:
			if event.pressed:
				press(event.position)
			else:
				release(event.position)
	elif event is InputEventMouseMotion and not gesture.is_empty() and fingers.size() < 2:
		drag(event.position)

func press(pos):
	var cell = cell_at(pos)
	var plot = game.field_at(cell)
	gesture = {"start": pos, "last": pos, "moved": false, "kind": "pan", "visited": []}
	if mode == "plow" and game.on_land(cell):
		gesture["kind"] = "plow"
		plow(cell, false)
	elif mode == "move" and plot != null:
		gesture["kind"] = "carry"
		carried = plot
		mode_changed.emit()
		queue_redraw()
	elif mode != "" and mode != "plow" and mode != "move" and plot != null:
		gesture["kind"] = "paint"
		gesture["visited"].append(cell)
		apply(plot, mode == "seed")

func drag(pos):
	if pos.distance_to(gesture["start"]) > TAP_SLOP:
		gesture["moved"] = true
	var cell = cell_at(pos)
	if gesture["kind"] == "pan" and gesture["moved"]:
		position += pos - gesture["last"]
	elif gesture["kind"] == "plow":
		plow(cell, true)
	elif gesture["kind"] == "paint" and not gesture["visited"].has(cell):
		gesture["visited"].append(cell)
		var plot = game.field_at(cell)
		if plot != null:
			apply(plot, true)
	gesture["last"] = pos

func release(pos):
	if gesture.is_empty():
		return
	var g = gesture
	gesture = {}
	var cell = cell_at(pos)
	if g["kind"] == "carry" and g["moved"]:
		drop(cell)
		return
	if g["kind"] != "pan" or g["moved"]:
		return
	if mode == "":
		tapped_field.emit(game.field_at(cell), pos)
	elif mode == "move" and carried != null and game.on_land(cell):
		drop(cell)
	else:
		set_mode("")  # لمس مكان فاضي يلغي

func plow(cell, dragging):
	# السحب يحرث الحقول المجانية فقط حتى لا تُصرف العملات بالغلط
	if dragging and game.next_field_cost() > 0:
		return
	var error = game.place_field(cell)
	if error != "":
		message.emit(error)
	after_change()

func drop(cell):
	if game.move_field(carried, cell):
		carried = null
		after_change()

func apply(plot, silent):
	var result = game.use_tool(plot, mode)
	if result["ok"] or not silent:
		message.emit(result["text"])
	if result["ok"]:
		after_change()

func after_change():
	game.save_game()
	mode_changed.emit()
	changed.emit()
	queue_redraw()
