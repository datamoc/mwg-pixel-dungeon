export class Point {
	x = 0;
	y = 0;

	constructor(x = 0, y = 0) {
		this.x = x;
		this.y = y;
	}

	static from(p: Point): Point {
		return new Point(p.x, p.y);
	}

	set(x: number, y: number): this {
		this.x = x;
		this.y = y;
		return this;
	}

	setPoint(p: Point): this {
		this.x = p.x;
		this.y = p.y;
		return this;
	}

	clone(): Point {
		return new Point(this.x, this.y);
	}

	//Java truncates toward zero on the int cast, so Math.trunc rather than Math.floor
	scale(f: number): this {
		this.x = Math.trunc(this.x * f);
		this.y = Math.trunc(this.y * f);
		return this;
	}

	offset(dx: number, dy: number): this {
		this.x += dx;
		this.y += dy;
		return this;
	}

	offsetPoint(d: Point): this {
		this.x += d.x;
		this.y += d.y;
		return this;
	}

	equals(o: unknown): boolean {
		return o instanceof Point && o.x === this.x && o.y === this.y;
	}
}
