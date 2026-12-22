import React from "react"
import { CategoryFilterDemo } from "../assignments/_components/category-filter-demo"

export default function CategoryTooltipDemoPage() {
  return (
    <div className="container mx-auto py-8">
      <div className="max-w-4xl mx-auto">
        <div className="mb-8">
          <h1 className="text-3xl font-bold text-gray-900 mb-2">
            Category Selector Tooltip Demo
          </h1>
          <p className="text-gray-600">
            This page demonstrates the category selector tooltip that pops up to the right when clicked.
          </p>
        </div>

        <div className="space-y-8">
          {/* Basic Demo */}
          <div className="bg-white rounded-lg border border-gray-200 p-6">
            <h2 className="text-xl font-semibold text-gray-900 mb-4">
              Basic Category Filter
            </h2>
            <p className="text-gray-600 mb-4">
              Click the button below to see the category selector tooltip in action:
            </p>
            <CategoryFilterDemo />
          </div>

          {/* Usage Instructions */}
          <div className="bg-white rounded-lg border border-gray-200 p-6">
            <h2 className="text-xl font-semibold text-gray-900 mb-4">
              How to Use
            </h2>
            <div className="space-y-4 text-gray-600">
              <div>
                <h3 className="font-medium text-gray-900 mb-2">1. Import the Component</h3>
                <pre className="bg-gray-100 p-3 rounded text-sm overflow-x-auto">
{`import { CategorySelectorTooltip } from "@/components/ui/category-selector-tooltip"`}
                </pre>
              </div>
              
              <div>
                <h3 className="font-medium text-gray-900 mb-2">2. Use in Your Component</h3>
                <pre className="bg-gray-100 p-3 rounded text-sm overflow-x-auto">
{`<CategorySelectorTooltip
  categories={categories}
  selectedCategoryId={selectedCategoryId}
  onCategorySelect={handleCategorySelect}
  trigger={<Button>Select Category</Button>}
/>`}
                </pre>
              </div>
              
              <div>
                <h3 className="font-medium text-gray-900 mb-2">3. Features</h3>
                <ul className="list-disc list-inside space-y-1 ml-4">
                  <li>Pops up to the right of the trigger element</li>
                  <li>Shows all active categories with icons and descriptions</li>
                  <li>Highlights the currently selected category</li>
                  <li>Automatically closes when a selection is made</li>
                  <li>Responsive design with scrollable content</li>
                </ul>
              </div>
            </div>
          </div>

          {/* Integration Example */}
          <div className="bg-white rounded-lg border border-gray-200 p-6">
            <h2 className="text-xl font-semibold text-gray-900 mb-4">
              Integration Example
            </h2>
            <p className="text-gray-600 mb-4">
              This tooltip is already integrated into the assignments table. You can see it in action by:
            </p>
            <ol className="list-decimal list-inside space-y-2 text-gray-600 ml-4">
              <li>Navigate to <code className="bg-gray-100 px-1 rounded">/dashboard/stock/assignments</code></li>
              <li>Look for the &quot;Category&quot; filter button in the table headereader</li>
              <li>Click it to see the tooltip with available categories</li>
              <li>Select a category to filter the assignments table</li>
            </ol>
          </div>
        </div>
      </div>
    </div>
  )
}
