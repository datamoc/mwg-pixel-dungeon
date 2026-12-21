import { PointF } from './PointF';

export class RectF {
	left = 0;
	top = 0;
	right = 0;
	bottom = 0;

	constructor(left = 0, top = 0, right = 0, bottom = 0) {
		this.left = left;
		this.top = top;
		this.right = right;
		this.bottom = bottom;
	}

	static from(r: RectF): RectF {
		return new RectF(r.left, r.top, r.right, r.bottom);
	}

	width(): number {
		return this.right - this.left;
	}

	height(): number {
		return this.bottom - this.top;
	}

	square(): number {
		return this.width() * this.height();
	}

	isEmpty(): boolean {
		return this.right <= this.left || this.bottom <= this.top;
	}

	setEmpty(): this {
		this.left = this.right = this.top = this.bottom = 0;
		return this;
	}

	set(left: number, top: number, right: number, bottom: number): this {
		this.left = left;
		this.top = top;
		this.right = right;
		this.bottom = bottom;
		return this;
	}

	setRect(rect: RectF): this {
		return this.set(rect.left, rect.top, rect.right, rect.bottom);
	}

	offset(dx: number, dy: number): this {
		this.left += dx;
		this.right += dx;
		this.top += dy;
		this.bottom += dy;
		return this;
	}

	offsetPoint(d: PointF): this {
		return this.offset(d.x, d.y);
	}

	resize(w: number, h: number): this {
		this.right = this.left + w;
		this.bottom = this.top + h;
		return this;
	}

	shift(x: number, y: number): RectF {
		return new RectF(this.left + x, this.top + y, this.right + x, this.bottom + y);
	}

	scale(a: number): RectF {
		return new RectF(this.left * a, this.top * a, this.right * a, this.bottom * a);
	}

	union(x: number, y: number): RectF {
		if (this.isEmpty()) {
			return this.set(x, y, x + 1, y + 1);
		}
		if (x < this.left) this.left = x;
		else if (x >= this.right) this.right = x + 1;
		if (y < this.top) this.top = y;
		else if (y >= this.bottom) this.bottom = y + 1;
		return this;
	}

	unionPoint(p: PointF): RectF {
		return this.union(p.x, p.y);
	}

	unionRect(other: RectF): RectF {
		if (this.isEmpty()) {
			return this.setRect(other);
		}
		if (other.isEmpty()) {
			return this;
		}
		if (other.left < this.left) this.left = other.left;
		if (other.top < this.top) this.top = other.top;
		if (other.right > this.right) this.right = other.right;
		if (other.bottom > this.bottom) this.bottom = other.bottom;
		return this;
	}

	intersect(other: RectF): RectF {
		const result = new RectF();
		result.left = Math.max(this.left, other.left);
		result.right = Math.min(this.right, other.right);
		result.top = Math.max(this.top, other.top);
		result.bottom = Math.min(this.bottom, other.bottom);
		return result;
	}

	inside(p: PointF): boolean {
		return p.x >= this.left && p.x < this.right && p.y >= this.top && p.y < this.bottom;
	}

	center(): PointF {
		return new PointF((this.left + this.right) / 2, (this.top + this.bottom) / 2);
	}
}
