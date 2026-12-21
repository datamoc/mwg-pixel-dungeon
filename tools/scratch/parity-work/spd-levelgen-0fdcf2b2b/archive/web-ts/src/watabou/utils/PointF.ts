import { Point } from './Point';

export class PointF {
	static readonly PI = 3.1415926;
	static readonly PI2 = PointF.PI * 2;
	static readonly G2R = PointF.PI / 180;

	x = 0;
	y = 0;

	constructor(x = 0, y = 0) {
		this.x = x;
		this.y = y;
	}

	static from(p: PointF | Point): PointF {
		return new PointF(p.x, p.y);
	}

	clone(): PointF {
		return new PointF(this.x, this.y);
	}

	scale(f: number): this {
		this.x *= f;
		this.y *= f;
		return this;
	}

	invScale(f: number): this {
		this.x /= f;
		this.y /= f;
		return this;
	}

	set(x: number, y: number): this {
		this.x = x;
		this.y = y;
		return this;
	}

	setPoint(p: PointF | Point): this {
		this.x = p.x;
		this.y = p.y;
		return this;
	}

	setBoth(v: number): this {
		this.x = v;
		this.y = v;
		return this;
	}

	polar(a: number, l: number): this {
		this.x = l * Math.cos(a);
		this.y = l * Math.sin(a);
		return this;
	}

	offset(dx: number, dy: number): this {
		this.x += dx;
		this.y += dy;
		return this;
	}

	offsetPoint(p: PointF): this {
		this.x += p.x;
		this.y += p.y;
		return this;
	}

	negate(): this {
		this.x = -this.x;
		this.y = -this.y;
		return this;
	}

	normalize(): this {
		const l = this.length();
		this.x /= l;
		this.y /= l;
		return this;
	}

	floor(): Point {
		return new Point(Math.trunc(this.x), Math.trunc(this.y));
	}

	length(): number {
		return Math.sqrt(this.x * this.x + this.y * this.y);
	}

	static sum(a: PointF, b: PointF): PointF {
		return new PointF(a.x + b.x, a.y + b.y);
	}

	static diff(a: PointF, b: PointF): PointF {
		return new PointF(a.x - b.x, a.y - b.y);
	}

	static inter(a: PointF, b: PointF, d: number): PointF {
		return new PointF(a.x + (b.x - a.x) * d, a.y + (b.y - a.y) * d);
	}

	static distance(a: PointF, b: PointF): number {
		const dx = a.x - b.x;
		const dy = a.y - b.y;
		return Math.sqrt(dx * dx + dy * dy);
	}

	static angle(x: number, y: number): number {
		return Math.atan2(y, x);
	}

	static angleBetween(start: PointF, end: PointF): number {
		return Math.atan2(end.y - start.y, end.x - start.x);
	}

	equals(o: unknown): boolean {
		return o instanceof PointF && o.x === this.x && o.y === this.y;
	}
}
