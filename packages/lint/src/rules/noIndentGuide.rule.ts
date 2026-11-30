import type {Context, ESTree, Rule} from "@oxlint/plugins";

const INDENT_GUIDE_CLASS_PATTERN = /(?:^|[\s:"'`])border-[lsx](?:-[^\s"'`]+)?(?=[\s"'`]|$)/u;

const checkClassText = (context: Context, node: ESTree.Node, classText: string) => {
  if (INDENT_GUIDE_CLASS_PATTERN.test(classText)) context.report({messageId: "indentGuide", node});
};

export const noIndentGuideRule: Rule = {
  create(context) {
    return {
      Literal(node) {
        if (typeof node.value === "string") checkClassText(context, node, node.value);
      },
      TemplateElement(node) {
        checkClassText(context, node, node.value.raw);
      }
    };
  },
  meta: {
    docs: {description: "Show nesting with indentation and the open row's highlight, never a guide line."},
    messages: {
      indentGuide:
        "This class list draws a left border (border-l, border-s or border-x), the guide line of a nested list. The " +
        "Sessions view shows nesting with indentation alone, and its open collapsible row is lifted a level by " +
        "@pkg/ui's CollapsibleTrigger, so guide lines only add noise. Indent the nested list with padding instead."
    },
    schema: [],
    type: "problem"
  }
};
