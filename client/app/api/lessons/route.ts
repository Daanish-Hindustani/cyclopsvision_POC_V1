import { NextRequest, NextResponse } from 'next/server';

const BACKEND_URL = 'http://localhost:8000';

export async function GET() {
    const response = await fetch(`${BACKEND_URL}/api/lessons/`);
    const data = await response.json();
    return NextResponse.json(data);
}

export async function POST(request: NextRequest) {
    const formData = await request.formData();

    const response = await fetch(`${BACKEND_URL}/api/lessons/`, {
        method: 'POST',
        body: formData,
    });

    if (!response.ok) {
        return NextResponse.json(
            { error: 'Failed to create lesson' },
            { status: response.status }
        );
    }

    const data = await response.json();
    return NextResponse.json(data);
}
